import { expect } from '@playwright/test';
import dayjs from 'dayjs';
import Budget from '../../server/models/Budget.js';
import Category from '../../server/models/Category.js';
import Transaction from '../../server/models/Transaction.js';
import { expectCentered, expectNoScroll, test, useDatabase } from './helpers.js';

const data = useDatabase();

const THIS_MONTH = dayjs().format('YYYY-MM');
const LAST_MONTH = dayjs().subtract(1, 'month').format('YYYY-MM');

let user;
let count = 0;
test.beforeEach(async ({ context, baseURL }) => {
  count += 1;
  user = await data.createUser(`nguoi-${count}`);
  await context.addCookies([{ name: 'token', value: user.token, url: baseURL, httpOnly: true }]);
});

const list = (page) => page.getByRole('region', { name: 'Danh sách ngân sách' });
const summary = (page) => page.getByRole('region', { name: 'Tổng ngân sách' });
const row = (page, name) => list(page).getByRole('button', { name });
const form = (page) => page.getByRole('dialog', { name: /Đặt hạn mức|Sửa hạn mức/ });
const amount = (page) => form(page).getByLabel('Hạn mức mỗi tháng');
const save = (page) => form(page).getByRole('button', { name: 'Lưu' }).click();

// budgets: [tên, tháng, hạn mức]. spent: [tên, tháng, số tiền]
async function seed({ budgets = [], spent = [] }) {
  const categories = await Category.find({ walletId: user.wallet._id });
  const base = (name) => ({
    walletId: user.wallet._id,
    categoryId: categories.find((item) => item.name === name)._id,
  });
  await Budget.insertMany(budgets.map(([name, month, limit]) => ({ ...base(name), month, limit })));
  await Transaction.insertMany(
    spent.map(([name, month, value]) => ({
      ...base(name),
      userId: user.user._id,
      type: 'expense',
      amount: value,
      date: `${month}-01`,
    })),
  );
}

async function open(page) {
  await page.goto('/budgets');
  await expect(list(page)).toHaveAttribute('aria-busy', 'false');
}

test('đặt, sửa rồi bỏ hạn mức, tải lại trang vẫn đúng', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('link', { name: 'Ngân sách' }).click();
  await expect(page).toHaveTitle('Ngân sách | Quản lý chi tiêu');
  await expect(summary(page)).toContainText('Chạm vào một danh mục để đặt hạn mức');

  await row(page, 'Ăn uống').click();
  await expect(amount(page)).toBeFocused();
  await save(page);
  await expect(form(page)).toContainText('Hãy nhập số tiền');
  await amount(page).fill('2');
  await form(page).getByRole('button', { name: '200.000đ' }).click();
  await save(page);
  await expect(row(page, 'Ăn uống')).toContainText('0đ / 200.000đ');

  await row(page, 'Ăn uống').click();
  await expect(amount(page)).toHaveValue('200.000');
  await amount(page).fill('500000');
  await save(page);
  await expect(row(page, 'Ăn uống')).toContainText('0đ / 500.000đ');
  await page.reload();
  await expect(row(page, 'Ăn uống')).toContainText('Đã dùng 0%, còn 500.000đ');

  await row(page, 'Ăn uống').click();
  await form(page).getByRole('button', { name: 'Bỏ hạn mức' }).click();
  await page.getByRole('dialog', { name: /Bỏ hạn mức của/ }).getByRole('button', { name: 'Bỏ hạn mức' }).click();
  await expect(row(page, 'Ăn uống')).toContainText('Đặt hạn mức');
});

test('dư thì cộng, vượt thì trừ, và nói rõ cho người dùng', async ({ page }) => {
  await seed({
    budgets: [
      ['Ăn uống', LAST_MONTH, 2_000_000],
      ['Giải trí', LAST_MONTH, 600_000],
    ],
    spent: [
      ['Ăn uống', LAST_MONTH, 1_640_000],
      ['Giải trí', LAST_MONTH, 690_000],
      ['Giải trí', THIS_MONTH, 520_000],
      ['Học tập', THIS_MONTH, 150_000],
    ],
  });
  await open(page);
  await expect(row(page, 'Ăn uống')).toContainText('0đ / 2.360.000đ');
  await expect(row(page, 'Ăn uống')).toContainText('Cộng 360.000đ dư tháng trước');
  await expect(row(page, 'Giải trí')).toContainText('520.000đ / 510.000đ');
  await expect(row(page, 'Giải trí')).toContainText('Vượt 10.000đ');
  await expect(row(page, 'Giải trí')).toContainText('Trừ 90.000đ vượt tháng trước');
  await expect(row(page, 'Học tập')).toContainText('Đã chi 150.000đ');
  await expect(summary(page)).toContainText('2.870.000đ');
  await expect(summary(page)).toContainText('Hãy bớt chi ở mục khác');

  await page.getByRole('button', { name: 'Tháng sau' }).click();
  await expect(row(page, 'Giải trí')).toContainText('Trừ 10.000đ vượt tháng trước');
  await expect(page.getByRole('button', { name: 'Tháng sau' })).toBeDisabled();
});

test('các mốc 79%, 80%, sát 100%, đúng 100% và khi bị trừ quá hạn mức', async ({ page }) => {
  await seed({
    budgets: ['Ăn uống', 'Đi lại', 'Nhà ở', 'Học tập'].map((name) => [name, THIS_MONTH, 100_000]).concat([['Giải trí', LAST_MONTH, 100_000]]),
    spent: [
      ['Ăn uống', THIS_MONTH, 79_999],
      ['Đi lại', THIS_MONTH, 80_000],
      ['Nhà ở', THIS_MONTH, 99_999],
      ['Học tập', THIS_MONTH, 100_000],
      ['Giải trí', LAST_MONTH, 250_000],
    ],
  });
  await open(page);
  await expect(row(page, 'Ăn uống')).toContainText('Đã dùng 79%, còn 20.001đ');
  await expect(row(page, 'Đi lại')).toContainText('Sắp hết: đã dùng 80%, còn 20.000đ');
  await expect(row(page, 'Nhà ở')).toContainText('Sắp hết: đã dùng 99%, còn 1đ');
  await expect(row(page, 'Học tập')).toContainText('Đã dùng hết');
  await expect(row(page, 'Giải trí')).toContainText('0đ / -50.000đ');
  await expect(row(page, 'Giải trí')).toContainText('Vượt 50.000đ');
});

test('ghi khoản chi: dưới 80% thì không nhắc, từ 80% thì nhắc', async ({ page }) => {
  await seed({ budgets: [['Ăn uống', THIS_MONTH, 100_000]] });
  await page.goto('/transactions');
  const add = async (value) => {
    await page.getByRole('button', { name: 'Ghi khoản mới' }).click();
    const dialog = page.getByRole('dialog', { name: 'Ghi khoản mới' });
    await dialog.getByLabel('Số tiền').fill(value);
    await dialog.getByText('Ăn uống', { exact: true }).click();
    const checked = page.waitForResponse('**/api/budgets?*');
    await dialog.locator('button[type="submit"]').click();
    await checked;
    await expect(dialog).toBeHidden();
  };
  await add('50000');
  await expect(page.getByText('Ngân sách "Ăn uống"')).toHaveCount(0);
  await add('30000');
  await expect(page.getByText('Ngân sách "Ăn uống": Sắp hết: đã dùng 80%, còn 20.000đ')).toBeVisible();
  await add('45000');
  await expect(page.getByText('Ngân sách "Ăn uống": Vượt 25.000đ')).toBeVisible();
});

test('không tải được ngân sách thì khoản chi vẫn ghi xong, không báo lỗi', async ({ page }) => {
  await page.route('**/api/budgets?*', (route) => route.abort());
  await page.goto('/transactions');
  await page.getByRole('button', { name: 'Ghi khoản mới' }).click();
  const dialog = page.getByRole('dialog', { name: 'Ghi khoản mới' });
  await dialog.getByLabel('Số tiền').fill('50000');
  await dialog.getByText('Ăn uống', { exact: true }).click();
  await dialog.locator('button[type="submit"]').click();
  await expect(page.getByText('Đã ghi 50.000đ')).toBeVisible();
  await expect(page.locator('.ant-message-error')).toHaveCount(0);
});

test('mất mạng: có nút tải lại; khi lưu thì báo lỗi và giữ số đã nhập', async ({ page }) => {
  await page.route('**/api/budgets?*', (route) => route.abort());
  await page.goto('/budgets');
  await expect(list(page)).toContainText('Không có kết nối mạng');
  await page.unroute('**/api/budgets?*');
  await list(page).getByRole('button', { name: 'Tải lại' }).click();

  await row(page, 'Ăn uống').click();
  await amount(page).fill('70000');
  await page.route('**/api/budgets', (route) => route.abort());
  await save(page);
  await expect(page.locator('.ant-message-error')).toContainText('Không có kết nối mạng');
  await expect(amount(page)).toHaveValue('70.000');
});

test('danh mục ẩn: còn hạn mức thì chỉ bỏ được, không có hạn mức thì không hiện', async ({ page }) => {
  await seed({ budgets: [['Ăn uống', THIS_MONTH, 100_000]] });
  await Category.updateMany({ walletId: user.wallet._id, name: { $in: ['Ăn uống', 'Đi lại'] } }, { hidden: true });
  await open(page);
  await expect(row(page, 'Đi lại')).toHaveCount(0);
  await row(page, 'Ăn uống (đang ẩn)').click();
  await expect(form(page).getByRole('button', { name: 'Lưu' })).toHaveCount(0);
  await expect(form(page).getByRole('button', { name: 'Bỏ hạn mức' })).toBeVisible();
});

test('nhấn Enter hai lần liền chỉ gửi một yêu cầu', async ({ page }) => {
  let requests = 0;
  await page.route('**/api/budgets', async (route) => {
    requests += 1;
    await new Promise((resolve) => setTimeout(resolve, 300));
    await route.continue();
  });
  await open(page);
  await row(page, 'Ăn uống').click();
  await expect(amount(page)).toBeFocused();
  await amount(page).fill('90000');
  await page.keyboard.press('Enter');
  await page.keyboard.press('Enter');
  await expect(row(page, 'Ăn uống')).toContainText('0đ / 90.000đ');
  expect(requests).toBe(1);
});

// Tên các hiệu ứng CSS đang chạy hoặc đang chờ trong vùng nội dung
const animations = (page) =>
  page.evaluate(() => {
    const running = document.getAnimations().filter(({ effect }) => effect.target?.closest('main'));
    return [...new Set(running.map((animation) => animation.animationName ?? 'transition'))];
  });

const withOver = {
  budgets: [['Ăn uống', THIS_MONTH, 100_000]],
  spent: [['Ăn uống', THIS_MONTH, 150_000]],
};

test('mở trang: các dòng, thanh tiến độ và chữ báo vượt có hiệu ứng', async ({ page }) => {
  await seed(withOver);
  await open(page);
  expect(await animations(page)).toEqual(expect.arrayContaining(['rise', 'fill', 'shake', 'turn']));
});

test('đổi hạn mức: thanh tiến độ co giãn tới mức mới, không chạy lại từ đầu', async ({ page }) => {
  await seed({ ...withOver, budgets: [['Ăn uống', THIS_MONTH, 200_000]] });
  await open(page);
  const bar = row(page, 'Ăn uống').locator('.animate-fill');
  await bar.evaluate((element) => {
    element.dataset.same = 'yes';
    element.addEventListener('transitionend', () => (element.dataset.moved = 'yes'));
  });
  await row(page, 'Ăn uống').click();
  await amount(page).fill('600000');
  await save(page);
  await expect(row(page, 'Ăn uống')).toContainText('Đã dùng 25%');
  await expect(bar).toHaveAttribute('data-moved', 'yes');
  await expect(bar).toHaveAttribute('data-same', 'yes');
});

test('người tắt hiệu ứng: không có chuyển động nào mà vẫn đủ nội dung', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await seed(withOver);
  await open(page);
  await expect(row(page, 'Ăn uống')).toContainText('Vượt 50.000đ');
  expect(await animations(page)).toEqual([]);
  await row(page, 'Đi lại').click();
  await amount(page).fill('90000');
  await save(page);
  await expect(row(page, 'Đi lại')).toContainText('0đ / 90.000đ');
});

for (const [width, height] of [
  [320, 568],
  [375, 667],
  [768, 1024],
  [1280, 600],
  [1440, 900],
]) {
  test(`${width}x${height}: vừa một màn hình, số cực lớn không tràn`, async ({ page }) => {
    await seed({
      budgets: [
        ['Ăn uống', LAST_MONTH, 999_999_999_999],
        ['Giải trí', LAST_MONTH, 1],
      ],
      spent: [
        ['Ăn uống', THIS_MONTH, 999_999_999_999],
        ['Giải trí', LAST_MONTH, 999_999_999_999],
      ],
    });
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await open(page);
    await expectNoScroll(page, 'danh sách');
    // Chữ không tràn ngang khỏi danh sách, khỏi thẻ tổng và khỏi menu
    const overflowing = await page.evaluate(() =>
      [...document.querySelectorAll('main section, main section button, nav a')]
        .filter((element) => element.scrollWidth > element.clientWidth + 1)
        .map((element) => element.textContent.slice(0, 40)),
    );
    expect(overflowing).toEqual([]);
    // Danh sách còn đủ chỗ để xem và bấm
    expect((await list(page).boundingBox()).height).toBeGreaterThan(150);

    await row(page, 'Ăn uống').click();
    await expect(form(page).getByRole('button', { name: 'Lưu' })).toBeInViewport({ ratio: 1 });
    await expectNoScroll(page, 'hộp thoại');
    await expectCentered(page, form(page));
  });
}
