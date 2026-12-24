import { expect } from '@playwright/test';
import dayjs from 'dayjs';
import { readSheet } from 'read-excel-file/node';
import Category from '../../server/models/Category.js';
import Transaction from '../../server/models/Transaction.js';
import { expectCentered, expectNoScroll, test, useDatabase } from './helpers.js';

const data = useDatabase();

const TODAY = dayjs().format('YYYY-MM-DD');
const LAST_MONTH = dayjs().subtract(1, 'month').format('YYYY-MM');

// Mỗi test có một người dùng mới, đã đăng nhập sẵn
let user;
let count = 0;
test.beforeEach(async ({ context, baseURL }) => {
  count += 1;
  user = await data.createUser(`nguoi-${count}`);
  await context.addCookies([{ name: 'token', value: user.token, url: baseURL, httpOnly: true }]);
});

const list = (page) => page.getByRole('region', { name: 'Danh sách giao dịch' });
const card = (page) => page.getByRole('region', { name: 'Tổng kết tháng' });
const row = (page, text) => list(page).getByRole('button', { name: text });
const form = (page) => page.getByRole('dialog', { name: /Ghi khoản mới|Sửa giao dịch/ });
const filterBy = (page, name) => page.locator('main .ant-segmented').getByText(name, { exact: true }).click();
const amount = (page) => form(page).getByLabel('Số tiền');

// Tạo sẵn giao dịch trong database: [tên danh mục, số tiền, ghi chú, ngày]
async function seed(...items) {
  const categories = await Category.find({ walletId: user.wallet._id });
  await Transaction.insertMany(
    items.map(([name, value, note, date = TODAY]) => {
      const category = categories.find((item) => item.name === name);
      return {
        walletId: user.wallet._id,
        userId: user.user._id,
        categoryId: category._id,
        type: category.type,
        amount: value,
        note,
        date,
      };
    }),
  );
}

async function open(page) {
  await page.goto('/transactions');
  await expect(list(page)).toHaveAttribute('aria-busy', 'false');
}

async function openForm(page) {
  await page.getByRole('button', { name: 'Ghi khoản mới' }).click();
  await expect(amount(page)).toBeFocused();
}

const pickCategory = (page, name) => form(page).getByText(name, { exact: true }).click();
const submit = (page) => form(page).locator('button[type="submit"]').click();

test('tháng trống, ghi khoản đầu tiên, tải lại trang vẫn còn', async ({ page }) => {
  await open(page);
  await expect(page.getByText('Tháng này chưa có khoản nào')).toBeVisible();

  await openForm(page);
  await amount(page).fill('50000');
  await expect(amount(page)).toHaveValue('50.000');
  await pickCategory(page, 'Ăn uống');
  await form(page).getByLabel('Ghi chú').fill('Phở sáng');
  await submit(page);
  await expect(form(page)).toBeHidden();

  for (const reload of [false, true]) {
    if (reload) await page.reload();
    await expect(row(page, 'Phở sáng')).toContainText('-50.000đ');
    await expect(list(page)).toContainText('Hôm nay');
    await expect(card(page)).toContainText('Tháng này chưa có khoản thu');
  }
  const saved = await Transaction.findOne({ walletId: user.wallet._id });
  expect(saved).toMatchObject({ amount: 50000, note: 'Phở sáng', date: TODAY, type: 'expense' });
});

test('ghi khoản thu: tổng tháng và phần trăm đổi theo', async ({ page }) => {
  await seed(['Ăn uống', 250000, 'Lẩu']);
  await open(page);
  await openForm(page);
  await amount(page).fill('1000000');
  await form(page).getByText('Khoản thu').click();
  await pickCategory(page, 'Lương');
  await submit(page);
  await expect(row(page, 'Lương')).toContainText('+1.000.000đ');
  await expect(card(page)).toContainText('750.000đ');
  await expect(card(page)).toContainText('Đã chi 25% số tiền thu vào');
});

test('gõ 35 thì gợi ý 35.000đ, chọn xong gợi ý biến mất', async ({ page }) => {
  await open(page);
  await openForm(page);
  await page.keyboard.type('35');
  await form(page).getByRole('button', { name: '35.000đ' }).click();
  await expect(amount(page)).toHaveValue('35.000');
  await expect(form(page).getByRole('button', { name: '350.000đ' })).toHaveCount(0);
});

test('ô số tiền chỉ nhận số, không quá 999 tỷ', async ({ page }) => {
  await open(page);
  await openForm(page);
  for (const [typed, shown] of [
    ['-1a2.5b', '125'],
    ['1.250.000', '1.250.000'],
    ['99999999999999', '999.999.999.999'],
  ]) {
    await amount(page).fill('');
    await amount(page).pressSequentially(typed);
    await amount(page).blur();
    await expect(amount(page)).toHaveValue(shown);
  }
});

test('thiếu số tiền hoặc danh mục thì báo lỗi, không gửi', async ({ page }) => {
  const requests = [];
  page.on('request', (request) => request.method() === 'POST' && requests.push(request.url()));
  await open(page);
  await openForm(page);
  await submit(page);
  await expect(form(page).getByText('Hãy nhập số tiền')).toBeVisible();
  await expect(form(page).getByText('Hãy chọn danh mục')).toBeVisible();

  // Chọn danh mục chi rồi đổi sang thu thì phải chọn lại
  await amount(page).fill('1000');
  await pickCategory(page, 'Ăn uống');
  await form(page).getByText('Khoản thu').click();
  await submit(page);
  await expect(form(page).getByText('Hãy chọn danh mục')).toBeVisible();
  expect(requests).toEqual([]);
});

test('sửa: điền sẵn giá trị cũ, lưu xong đổi theo; mở form mới thì trống', async ({ page }) => {
  await seed(['Ăn uống', 50000, 'Phở sáng']);
  await open(page);
  await row(page, 'Phở sáng').click();
  await expect(amount(page)).toHaveValue('50.000');
  await expect(form(page).getByRole('radio', { name: 'Ăn uống' })).toBeChecked();
  await expect(form(page).getByRole('button', { name: 'Lưu' })).toBeVisible();
  await amount(page).fill('60000');
  await pickCategory(page, 'Giải trí');
  await form(page).getByLabel('Ghi chú').fill('Xem phim');
  await submit(page);
  await expect(row(page, 'Xem phim')).toContainText('-60.000đ');
  await expect(row(page, 'Xem phim')).toContainText('Giải trí');
  await expect(list(page).getByText('Phở sáng')).toHaveCount(0);

  await openForm(page);
  await expect(amount(page)).toHaveValue('');
  await expect(form(page).getByLabel('Ghi chú')).toHaveValue('');
});

test('đổi ngày sang tháng trước thì chuyển tới tháng đó', async ({ page }) => {
  await open(page);
  await openForm(page);
  await amount(page).fill('20000');
  await pickCategory(page, 'Khác');
  await form(page).getByLabel('Ngày').click();
  const picker = page.locator('.ant-picker-dropdown:visible');
  await picker.locator('.ant-picker-header-prev-btn').click();
  await picker.locator(`td[title="${LAST_MONTH}-05"]`).click();
  await submit(page);
  await expect(page.getByRole('main').getByLabel('Chọn tháng')).toHaveValue(dayjs(LAST_MONTH).format('[Tháng] M, YYYY'));
  await expect(row(page, 'Khác')).toBeVisible();
  expect((await Transaction.findOne({ walletId: user.wallet._id })).date).toBe(`${LAST_MONTH}-05`);
});

test('không chọn được ngày mai và tháng sau', async ({ page }) => {
  await open(page);
  await expect(page.getByRole('button', { name: 'Tháng sau' })).toBeDisabled();
  await openForm(page);
  await form(page).getByLabel('Ngày').click();
  const day = (date) => page.locator(`.ant-picker-dropdown:visible td[title="${date}"]`);
  await expect(day(TODAY)).not.toHaveClass(/disabled/);
  await expect(day(dayjs().add(1, 'day').format('YYYY-MM-DD'))).toHaveClass(/disabled/);
});

test('xóa: hỏi trước, giữ lại được, xóa thật thì mất hẳn', async ({ page }) => {
  await seed(['Đi lại', 35000, 'Đổ xăng'], ['Ăn uống', 10000, 'Trà đá']);
  await open(page);
  await row(page, 'Đổ xăng').click();
  await form(page).getByRole('button', { name: 'Xóa' }).click();
  const confirm = page.getByRole('dialog', { name: 'Xóa khoản 35.000đ?' });
  await confirm.getByRole('button', { name: 'Giữ lại' }).click();
  await form(page).getByRole('button', { name: 'Xóa' }).click();
  await confirm.getByRole('button', { name: 'Xóa' }).click();
  await expect(list(page).getByText('Đổ xăng')).toHaveCount(0);
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(row(page, 'Trà đá')).toBeVisible();
  expect(await Transaction.countDocuments({ walletId: user.wallet._id })).toBe(1);
});

test('tháng trống: chọn Thu rồi về Tất cả thì không còn báo đang lọc', async ({ page }) => {
  await open(page);
  await filterBy(page, 'Thu');
  await expect(list(page)).toContainText('Không tìm thấy khoản nào');
  await filterBy(page, 'Tất cả');
  await expect(list(page)).toContainText('Tháng này chưa có khoản nào');
  await expect(page.getByRole('button', { name: 'Bỏ lọc' })).toHaveCount(0);
});

test('lọc theo loại, danh mục, ghi chú, rồi bỏ lọc', async ({ page }) => {
  await seed(
    ['Ăn uống', 50000, 'Phở sáng'],
    ['Giải trí', 90000, 'Vé xem phim'],
    ['Lương', 1000000, 'Lương tháng'],
  );
  await open(page);
  await expect(list(page).getByRole('listitem')).toHaveCount(3);

  await filterBy(page, 'Thu');
  await expect(list(page).getByRole('listitem')).toHaveCount(1);
  await expect(card(page)).toContainText('140.000đ');

  await filterBy(page, 'Tất cả');
  await page.getByLabel('Lọc theo danh mục').click();
  await page.locator('.ant-select-item-option[title="Giải trí"]').click();
  await expect(list(page).getByRole('listitem')).toHaveCount(1);
  await expect(row(page, 'Vé xem phim')).toBeVisible();

  await page.getByLabel('Tìm trong ghi chú').fill('PHỞ');
  await expect(page.getByText('Không tìm thấy khoản nào')).toBeVisible();
  await page.getByRole('button', { name: 'Bỏ lọc' }).click();
  await expect(list(page).getByRole('listitem')).toHaveCount(3);
  await expect(page.getByLabel('Tìm trong ghi chú')).toHaveValue('');

  await page.getByLabel('Tìm trong ghi chú').fill('PHỞ');
  await expect(list(page).getByRole('listitem')).toHaveCount(1);
});

test('đổi bộ lọc liên tiếp: kết quả về trễ của lần trước không đè lên lần sau', async ({ page }) => {
  await seed(['Ăn uống', 50000, 'Phở sáng'], ['Lương', 1000000, 'Lương tháng']);
  await open(page);
  await page.route('**/api/transactions?*type=expense*', async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 1200));
    await route.continue();
  });
  const slow = page.waitForResponse('**/api/transactions?*type=expense*');
  await filterBy(page, 'Chi');
  await filterBy(page, 'Thu');
  await expect(row(page, 'Lương tháng')).toBeVisible();
  await expect(list(page).getByText('Phở sáng')).toHaveCount(0);
  await slow;
  // Chờ thêm một nhịp để kết quả cũ có cơ hội hiện lên nếu code sai
  await page.waitForTimeout(300);
  await expect(row(page, 'Lương tháng')).toBeVisible();
  await expect(list(page).getByText('Phở sáng')).toHaveCount(0);
});

test('xem tháng trước', async ({ page }) => {
  await seed(['Ăn uống', 71000, 'Pizza', `${LAST_MONTH}-05`]);
  await open(page);
  await expect(page.getByText('Tháng này chưa có khoản nào')).toBeVisible();
  await page.getByRole('button', { name: 'Tháng trước' }).click();
  await expect(row(page, 'Pizza')).toBeVisible();
  await page.getByRole('button', { name: 'Tháng sau' }).click();
  await expect(page.getByText('Tháng này chưa có khoản nào')).toBeVisible();
});

test('có 25 khoản: hiện 20, bấm Xem thêm thì đủ', async ({ page }) => {
  await seed(...Array.from({ length: 25 }, (_, index) => ['Ăn uống', 1000, `khoản ${index}`]));
  await open(page);
  await expect(list(page).getByRole('listitem')).toHaveCount(20);
  await expect(list(page)).toContainText('-25.000đ');
  await page.getByRole('button', { name: 'Xem thêm 5 khoản' }).click();
  await expect(list(page).getByRole('listitem')).toHaveCount(25);
  await expect(page.getByRole('button', { name: /Xem thêm/ })).toHaveCount(0);
});

test('tải Excel của tháng đang xem', async ({ page }) => {
  await seed(['Ăn uống', 71000, 'Pizza', `${LAST_MONTH}-05`], ['Ăn uống', 1000, 'tháng này']);
  await open(page);
  await page.getByRole('button', { name: 'Tháng trước' }).click();
  await expect(row(page, 'Pizza')).toBeVisible();

  const waiting = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Tải Excel' }).click();
  const file = await waiting;
  expect(file.suggestedFilename()).toBe(`giao-dich-${LAST_MONTH}.xlsx`);
  const rows = await readSheet(await file.path());
  expect(rows[3].slice(1)).toEqual(['Ăn uống', 'Pizza', null, 71000]);
  expect(rows).toHaveLength(6);
});

test('danh mục ẩn không có trong form ghi mới, khoản cũ vẫn sửa được', async ({ page }) => {
  await seed(['Ăn uống', 50000, 'Phở sáng']);
  await Category.updateOne({ walletId: user.wallet._id, name: 'Ăn uống' }, { hidden: true });
  await open(page);
  await openForm(page);
  await expect(form(page).getByText('Đi lại')).toBeVisible();
  await expect(form(page).getByText('Ăn uống')).toHaveCount(0);
  await form(page).getByRole('button', { name: 'Hủy' }).click();
  await expect(form(page)).toBeHidden();

  await row(page, 'Phở sáng').click();
  await expect(form(page).getByRole('radio', { name: 'Ăn uống' })).toBeChecked();
  await amount(page).fill('55000');
  await submit(page);
  await expect(row(page, 'Phở sáng')).toContainText('-55.000đ');
});

test('chỉ dùng bàn phím, nhấn Enter hai lần liền chỉ ghi một khoản', async ({ page }) => {
  // Giữ yêu cầu 1 giây để lần Enter thứ hai chắc chắn rơi vào lúc đang gửi
  let requests = 0;
  await page.route('**/api/transactions', async (route) => {
    requests += 1;
    await new Promise((resolve) => setTimeout(resolve, 1000));
    await route.continue();
  });
  await open(page);
  await page.getByRole('button', { name: 'Ghi khoản mới' }).focus();
  await page.keyboard.press('Enter');
  await expect(amount(page)).toBeFocused();
  await page.keyboard.type('20000');
  await form(page).getByRole('radio', { name: 'Ăn uống' }).focus();
  await page.keyboard.press('Space');
  await form(page).getByLabel('Ghi chú').focus();
  await page.keyboard.type('Nước mía');
  await page.keyboard.press('Enter');
  await page.keyboard.press('Enter');
  await expect(row(page, 'Nước mía')).toBeVisible();
  await expect(form(page)).toBeHidden();
  expect(requests).toBe(1);
  expect(await Transaction.countDocuments({ walletId: user.wallet._id })).toBe(1);
});

test('mất mạng khi tải: có nút tải lại; khi ghi: báo lỗi, không mất chữ đã nhập', async ({ page }) => {
  await page.route('**/api/transactions**', (route) => route.abort());
  await page.goto('/transactions');
  await expect(list(page).getByText('Không có kết nối mạng')).toBeVisible();
  await page.unroute('**/api/transactions**');
  await page.getByRole('button', { name: 'Tải lại' }).click();
  await expect(page.getByText('Tháng này chưa có khoản nào')).toBeVisible();

  await page.route('**/api/transactions', (route) => route.abort());
  await openForm(page);
  await amount(page).fill('50000');
  await pickCategory(page, 'Ăn uống');
  await submit(page);
  await expect(page.getByText('Không có kết nối mạng')).toBeVisible();
  await expect(amount(page)).toHaveValue('50.000');
  await page.unroute('**/api/transactions');
  await submit(page);
  await expect(row(page, 'Ăn uống')).toBeVisible();
});

test('người tắt hiệu ứng vẫn ghi được', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page);
  await openForm(page);
  await amount(page).fill('1000');
  await pickCategory(page, 'Khác');
  await submit(page);
  await expect(row(page, 'Khác')).toBeVisible();
});

const sizes = [
  [320, 568],
  [375, 667],
  [390, 844],
  [768, 1024],
  [1280, 600],
  [1440, 900],
];
for (const [width, height] of sizes) {
  test(`${width}x${height}: vừa một màn hình, số cực lớn không đè nhau`, async ({ page }) => {
    await seed(
      ['Lương', 999_999_999_999, 'g'.repeat(200)],
      ['Ăn uống', 999_999_999_999, 'Rất nhiều tiền'],
      ...Array.from({ length: 15 }, () => ['Khác', 1000, '']),
    );
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await open(page);
    await expect(row(page, 'Rất nhiều tiền')).toHaveCount(1);
    await expectNoScroll(page, 'danh sách');

    const problems = await card(page).evaluate((element) => {
      const textBox = (node) => {
        const range = document.createRange();
        range.selectNodeContents(node);
        return range.getBoundingClientRect();
      };
      const outer = element.getBoundingClientRect();
      const boxes = [...element.querySelectorAll('p')].filter((p) => p.offsetParent).map(textBox);
      const outside = boxes.filter((box) => box.left < outer.left || box.right > outer.right);
      const overlapping = boxes.filter((a, index) =>
        boxes
          .slice(index + 1)
          .some(
            (b) =>
              a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1,
          ),
      );
      return { outside: outside.length, overlapping: overlapping.length };
    });
    expect(problems).toEqual({ outside: 0, overlapping: 0 });

    await expectCentered(page, page.getByRole('button', { name: 'Ghi khoản mới' }));
    await expect(page.getByRole('main').getByText('Tải Excel')).toBeInViewport({ ratio: 1 });
    const search = await page.getByLabel('Tìm trong ghi chú').boundingBox();
    expect(search.width).toBeGreaterThan(100);
    const cutLabels = await page
      .locator('main .ant-segmented-item-label')
      .evaluateAll((labels) =>
        labels.filter((label) => label.scrollWidth > label.clientWidth).map((label) => label.textContent),
      );
    expect(cutLabels).toEqual([]);

    await openForm(page);
    await expect(form(page).getByText('Ghi khoản mới')).toBeInViewport({ ratio: 1 });
    await expect(form(page).getByRole('button', { name: 'Ghi', exact: true })).toBeInViewport({ ratio: 1 });
    await expectNoScroll(page, 'hộp thoại');
    await expectCentered(page, form(page));
    await form(page).getByRole('button', { name: 'Hủy' }).click();
    await expect(form(page)).toBeHidden();

    await row(page, 'Rất nhiều tiền').click();
    await form(page).getByRole('button', { name: 'Xóa' }).click();
    const confirm = page.getByRole('dialog', { name: /Xóa khoản/ });
    await expectCentered(page, confirm);
    await confirm.getByRole('button', { name: 'Xóa' }).click();
    await expectCentered(page, page.locator('.ant-message-notice', { hasText: 'Đã xóa' }));
  });
}
