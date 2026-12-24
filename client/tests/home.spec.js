import { expect } from '@playwright/test';
import Category from '../../server/models/Category.js';
import Transaction from '../../server/models/Transaction.js';
import Wallet from '../../server/models/Wallet.js';
import { expectNoScroll, test, useDatabase } from './helpers.js';

const data = useDatabase();

// Ngày cố định giữa tháng, để kết quả so sánh cùng kỳ không phụ thuộc hôm nay là ngày mấy
const TODAY = '2026-06-15';

let user;
let count = 0;
test.beforeEach(async ({ context, page, baseURL }) => {
  count += 1;
  user = await data.createUser(`nguoi-${count}`);
  await context.addCookies([{ name: 'token', value: user.token, url: baseURL, httpOnly: true }]);
  await page.clock.setFixedTime(new Date(`${TODAY}T10:00:00`));
});

const region = (page, name) => page.getByRole('region', { name });
const balance = (page) => region(page, 'Số dư hiện có');
const chart = (page) => region(page, 'Thu chi 6 tháng');
const spending = (page) => region(page, 'Chi vào đâu');
const monthButton = (page, month) => chart(page).getByRole('button', { name: `Tháng ${month}` });
const form = (page) => page.getByRole('dialog', { name: 'Số tiền ban đầu' });
const amount = (page) => form(page).getByLabel('Số tiền ban đầu');

// Mỗi dòng: [tên danh mục, ngày, số tiền]
async function seed(...rows) {
  const categories = await Category.find({ walletId: user.wallet._id });
  await Transaction.insertMany(
    rows.map(([name, date, value]) => {
      const category = categories.find((item) => item.name === name);
      return {
        walletId: user.wallet._id,
        userId: user.user._id,
        categoryId: category._id,
        type: category.type,
        amount: value,
        date,
      };
    }),
  );
}

async function open(page) {
  await page.goto('/');
  await expect(balance(page).getByRole('button')).toBeEnabled();
}

test('người mới: số dư 0đ, có lời mời ghi khoản đầu tiên', async ({ page }) => {
  await open(page);
  await expect(page).toHaveTitle('Tổng quan | Quản lý chi tiêu');
  await expect(balance(page)).toContainText('0đ');
  await expect(chart(page)).toContainText('Biểu đồ sẽ hiện khi bạn ghi khoản đầu tiên');
  await spending(page).getByRole('link', { name: 'Ghi khoản mới' }).click();
  await expect(page).toHaveURL('/transactions');
});

test('số dư, chỉ số tháng này, so với cùng kỳ và danh mục đều đúng', async ({ page }) => {
  await seed(
    ['Lương', '2025-01-05', 1_000_000],
    ['Lương', '2026-05-05', 8_000_000],
    ['Ăn uống', '2026-05-15', 1_000_000],
    ['Ăn uống', '2026-05-16', 3_000_000],
    ['Lương', '2026-06-05', 10_000_000],
    ['Ăn uống', '2026-06-06', 1_500_000],
    ['Nhà ở', '2026-06-01', 4_500_000],
  );
  await open(page);
  // 1 + 8 - 1 - 3 + 10 - 1,5 - 4,5 triệu
  await expect(balance(page)).toContainText('9.000.000đ');

  const month = region(page, 'Tháng 6/2026');
  await expect(month).toContainText('10.000.000đ');
  await expect(month).toContainText('6.000.000đ');
  await expect(month).toContainText('25% so với cùng kỳ tháng trước');
  // Chi 6 triệu so với 1 triệu của 1-15/5, không tính khoản ngày 16/5
  await expect(month).toContainText('500% so với cùng kỳ tháng trước');
  await expect(month).toContainText('Để dành 40%');

  const rows = spending(page).getByRole('listitem');
  await expect(rows).toHaveCount(2);
  await expect(rows.nth(0)).toContainText(/Nhà ở.*4\.500\.000đ.*75%/);
  await expect(rows.nth(1)).toContainText(/Ăn uống.*1\.500\.000đ.*25%/);
});

test('chạm vào tháng khác thì chỉ số và danh mục đổi theo, dòng cũ trượt chứ không dựng lại', async ({ page }) => {
  await seed(
    ['Ăn uống', '2026-05-10', 300_000],
    ['Đi lại', '2026-05-10', 900_000],
    ['Ăn uống', '2026-06-10', 800_000],
    ['Đi lại', '2026-06-10', 200_000],
  );
  await open(page);
  const food = spending(page).getByRole('listitem').filter({ hasText: 'Ăn uống' });
  await expect(spending(page).getByRole('listitem').first()).toContainText('Ăn uống');
  await food.evaluate((element) => (element.dataset.same = 'yes'));

  await expect(monthButton(page, '6/2026')).toHaveAttribute('aria-pressed', 'true');
  await monthButton(page, '5/2026').click();
  await expect(monthButton(page, '5/2026')).toHaveAttribute('aria-pressed', 'true');
  await expect(region(page, 'Tháng 5/2026')).toContainText('1.200.000đ');
  await expect(region(page, 'Tháng 5/2026')).toContainText('Chi vượt thu');
  await expect(spending(page).getByRole('listitem').first()).toContainText('Đi lại');
  await expect(food).toHaveAttribute('data-same', 'yes');

  await monthButton(page, '4/2026').click();
  await expect(spending(page)).toContainText('Tháng này chưa có khoản chi');
});

test('nhập số tiền ban đầu: số dư đổi theo, tải lại vẫn còn, nhập lại 0 được', async ({ page }) => {
  await seed(['Ăn uống', '2026-06-10', 500_000]);
  await open(page);
  await expect(balance(page)).toContainText('-500.000đ');
  await expect(balance(page)).toContainText('Số dư đang âm');

  await balance(page).getByRole('button').click();
  await expect(amount(page)).toBeFocused();
  await amount(page).fill('2000000');
  await page.keyboard.press('Enter');
  await expect(form(page)).toBeHidden();
  await expect(balance(page)).toContainText('1.500.000đ');
  await expect(balance(page)).not.toContainText('Số dư đang âm');

  await page.reload();
  await expect(balance(page)).toContainText('1.500.000đ');
  await expect(balance(page)).toContainText('Số tiền ban đầu: 2.000.000đ');

  await balance(page).getByRole('button').click();
  await amount(page).fill('0');
  await form(page).getByRole('button', { name: 'Lưu' }).click();
  await expect(balance(page)).toContainText('Số tiền ban đầu: 0đ');
});

test('để trống thì báo lỗi; mất mạng khi lưu thì báo lỗi và giữ số đã nhập', async ({ page }) => {
  await open(page);
  await balance(page).getByRole('button').click();
  await amount(page).fill('');
  await form(page).getByRole('button', { name: 'Lưu' }).click();
  await expect(form(page).getByText('Hãy nhập số tiền')).toBeVisible();

  await page.route('**/api/wallets/*', (route) => route.abort());
  await amount(page).fill('700000');
  await form(page).getByRole('button', { name: 'Lưu' }).click();
  await expect(page.getByText('Không có kết nối mạng')).toBeVisible();
  await expect(amount(page)).toHaveValue('700.000');

  await page.unroute('**/api/wallets/*');
  await form(page).getByRole('button', { name: 'Lưu' }).click();
  await expect(form(page)).toBeHidden();
  await expect(balance(page)).toContainText('700.000đ');
});

test('nhấn Enter hai lần liền chỉ lưu một lần', async ({ page }) => {
  let requests = 0;
  await page.route('**/api/wallets/*', async (route) => {
    requests += 1;
    await new Promise((resolve) => setTimeout(resolve, 400));
    await route.continue();
  });
  await open(page);
  await balance(page).getByRole('button').click();
  await amount(page).fill('1000');
  await page.keyboard.press('Enter');
  await page.keyboard.press('Enter');
  await expect(form(page)).toBeHidden();
  expect(requests).toBe(1);
});

test('không tải được số liệu thì có nút tải lại', async ({ page }) => {
  await page.route('**/api/stats?*', (route) => route.abort());
  await page.goto('/');
  await expect(page.getByText('Không có kết nối mạng')).toBeVisible();
  await page.unroute('**/api/stats?*');
  await page.getByRole('button', { name: 'Tải lại' }).click();
  await expect(balance(page)).toContainText('0đ');
});

test('nhiều hơn 6 danh mục thì gộp các mục nhỏ thành một dòng', async ({ page }) => {
  const names = ['Ăn uống', 'Đi lại', 'Nhà ở', 'Học tập', 'Giải trí', 'Sức khỏe', 'Khác'];
  await seed(...names.map((name, index) => [name, '2026-06-01', (index + 1) * 100_000]));
  await open(page);
  const rows = spending(page).getByRole('listitem');
  await expect(rows).toHaveCount(6);
  await expect(rows.first()).toContainText('Khác');
  await expect(rows.last()).toContainText(/2 mục khác.*300\.000đ.*11%/);
});

test('người tắt hiệu ứng: thấy ngay số cuối cùng, không có chuyển động', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await seed(['Lương', '2026-06-01', 5_000_000]);
  await open(page);
  // Số chạy là lớp chữ nằm đè lên số thật
  await expect(balance(page).locator('p > span > span[aria-hidden]')).toHaveText('5.000.000đ');
  const running = await page.evaluate(
    () => document.getAnimations().filter(({ effect }) => effect.target?.closest('main')).length,
  );
  expect(running).toBe(0);
});

test('chuyển trang liên tục khi số còn đang chạy: không có lỗi JavaScript', async ({ page }) => {
  await seed(['Lương', '2026-06-01', 17_000_000]);
  await open(page);
  for (let i = 0; i < 12; i++) {
    await page.getByRole('link', { name: 'Danh mục' }).click();
    await page.getByRole('link', { name: 'Tổng quan' }).click();
    await expect(balance(page)).toContainText('17.000.000đ');
  }
});

test('số liệu về thì các khung đứng yên, không xê dịch', async ({ page }) => {
  await seed(['Lương', '2026-06-01', 17_000_000], ['Ăn uống', '2026-06-02', 9_000_000]);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  let release;
  const released = new Promise((resolve) => (release = resolve));
  await page.route('**/api/stats?*', async (route) => {
    await released;
    await route.continue();
  });
  await page.goto('/');
  const positions = () =>
    page.locator('main h1, main section').evaluateAll((items) =>
      items.map((item) => [item.ariaLabel, item.getBoundingClientRect().x, item.getBoundingClientRect().y]),
    );
  await expect(chart(page)).toBeVisible();
  const before = await positions();
  release();
  await expect(spending(page)).toContainText('Ăn uống');
  expect(await positions()).toEqual(before);
});

for (const [width, height] of [
  [320, 568],
  [375, 667],
  [768, 1024],
  [1024, 768],
  [1440, 900],
]) {
  test(`${width}x${height}: số cực lớn không tràn, biểu đồ không chồng cột`, async ({ page }) => {
    await Wallet.updateOne({ _id: user.wallet._id }, { openingBalance: 999_999_999_999 });
    await seed(
      ['Lương', '2026-06-01', 999_999_999_999],
      ['Nhà ở', '2026-06-01', 999_999_999_000],
      ['Ăn uống', '2026-06-01', 999],
    );
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await open(page);
    await expectNoScroll(page, 'trang');
    const overflowing = await page.evaluate(() =>
      [...document.querySelectorAll('main section, main li, main button, nav a')]
        .filter((element) => element.scrollWidth > element.clientWidth + 1)
        .map((element) => element.textContent.slice(0, 40)),
    );
    expect(overflowing).toEqual([]);
  });
}
