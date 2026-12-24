import { expect } from '@playwright/test';
import dayjs from 'dayjs';
import { readSheet } from 'read-excel-file/node';
import Category from '../../server/models/Category.js';
import Transaction from '../../server/models/Transaction.js';
import Wallet from '../../server/models/Wallet.js';
import { expectNoScroll, test, useDatabase } from './helpers.js';

const data = useDatabase();

const THIS_MONTH = dayjs().format('YYYY-MM');
const LAST_MONTH = dayjs().subtract(1, 'month').format('YYYY-MM');
const showMonth = (month) => dayjs(`${month}-01`).format('[Tháng] M, YYYY');

// Mỗi test có một người dùng mới, đã đăng nhập sẵn
let user;
let count = 0;
test.beforeEach(async ({ context, baseURL }) => {
  count += 1;
  user = await data.createUser(`nguoi-${count}`);
  await context.addCookies([{ name: 'token', value: user.token, url: baseURL, httpOnly: true }]);
});

const table = (page) => page.getByRole('table');
const picker = (page) => page.getByRole('main').getByLabel('Chọn tháng');
const downloadButton = (page) => page.getByRole('button', { name: 'Tải xuống' });
const rowOf = (page, text) => table(page).getByRole('row').filter({ hasText: text });

// Tạo sẵn giao dịch trong database: [tên danh mục, số tiền, ghi chú, ngày]
async function seed(items, { wallet = user.wallet, payer = user.user } = {}) {
  const categories = await Category.find({ walletId: wallet._id });
  await Transaction.insertMany(
    items.map(([name, amount, note, date]) => {
      const category = categories.find((item) => item.name === name);
      const { _id: categoryId, type } = category;
      return { walletId: wallet._id, userId: payer._id, categoryId, type, amount, note, date };
    }),
  );
}

async function createCouple(partnerName) {
  const partner = await data.createUser(partnerName);
  const wallet = await Wallet.create({ type: 'couple', members: [user.user._id, partner.user._id] });
  await Category.create({ walletId: wallet._id, name: 'Ăn uống', icon: 'coffee', type: 'expense' });
  return { wallet, partner };
}

test('xem đúng tháng đang mở, tải về, rồi quay lại vẫn ở tháng đó', async ({ page }) => {
  await seed([
    ['Ăn uống', 71000, 'Pizza', `${LAST_MONTH}-05`],
    ['Lương', 500000, '', `${LAST_MONTH}-02`],
    ['Ăn uống', 1000, 'tháng này', `${THIS_MONTH}-01`],
  ]);
  await page.goto('/transactions');
  await page.getByRole('button', { name: 'Tháng trước' }).click();
  await expect(page.getByText('Pizza')).toBeVisible();
  await page.getByRole('button', { name: 'Xem Excel' }).click();

  await expect(page).toHaveTitle('Xem file Excel | Quản lý chi tiêu');
  await expect(page.getByRole('link', { name: 'Giao dịch' })).toHaveAttribute('aria-current', 'page');
  await expect(page.getByText('2 giao dịch')).toBeVisible();
  await expect(rowOf(page, 'Pizza')).toContainText(dayjs(`${LAST_MONTH}-05`).format('DD/MM/YYYY'));
  await expect(rowOf(page, 'Pizza')).toContainText('71.000đ');
  await expect(rowOf(page, 'Tổng cộng')).toContainText('500.000đ');
  await expect(rowOf(page, 'Còn lại')).toContainText('429.000đ');
  await expect(table(page)).not.toContainText('tháng này');

  const waiting = page.waitForEvent('download');
  await downloadButton(page).click();
  const file = await waiting;
  expect(file.suggestedFilename()).toBe(`giao-dich-${LAST_MONTH}.xlsx`);
  const rows = await readSheet(await file.path());
  expect(rows[4].slice(1)).toEqual(['Ăn uống', 'Pizza', null, 71000]);
  expect(rows).toHaveLength(7);
  await expect(page.getByRole('button', { name: 'Đã tải' })).toBeVisible();
  await expect(downloadButton(page)).toBeVisible();

  await page.getByRole('button', { name: 'Về trang Giao dịch' }).click();
  await expect(picker(page)).toHaveValue(showMonth(LAST_MONTH));
  await expect(page.getByText('Pizza')).toBeVisible();
});

test('đổi tháng ngay trên trang, tải lại trang vẫn đúng tháng', async ({ page }) => {
  await seed([['Ăn uống', 71000, 'Pizza', `${LAST_MONTH}-05`]]);
  await page.goto('/transactions/excel');
  await expect(page.getByText('Tháng này chưa có khoản nào')).toBeVisible();
  await expect(downloadButton(page)).toBeDisabled();

  await page.getByRole('button', { name: 'Tháng trước' }).click();
  await expect(rowOf(page, 'Pizza')).toBeVisible();
  await page.reload();
  await expect(picker(page)).toHaveValue(showMonth(LAST_MONTH));
  await expect(rowOf(page, 'Pizza')).toBeVisible();
});

for (const month of ['abc', '2099-01', '2026-13']) {
  test(`địa chỉ có tháng sai "${month}" thì về tháng này`, async ({ page }) => {
    await page.goto(`/transactions/excel?month=${month}`);
    await expect(picker(page)).toHaveValue(showMonth(THIS_MONTH));
    await expect(page.getByText('Tháng này chưa có khoản nào')).toBeVisible();
  });
}

test('đổi tháng liên tiếp: kết quả về trễ của tháng trước không đè lên', async ({ page }) => {
  await seed([
    ['Ăn uống', 71000, 'Pizza', `${LAST_MONTH}-05`],
    ['Ăn uống', 1000, 'Trà đá', `${THIS_MONTH}-01`],
  ]);
  await page.goto('/transactions/excel');
  await expect(rowOf(page, 'Trà đá')).toBeVisible();
  const lastMonthRequest = `**/export/preview?*month=${LAST_MONTH}`;
  await page.route(lastMonthRequest, async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 2500));
    await route.continue();
  });
  // Chờ từ trước khi bấm, để không lỡ mất yêu cầu gửi đi quá nhanh
  const sent = page.waitForRequest(lastMonthRequest);
  const slow = page.waitForResponse(lastMonthRequest);
  await page.getByRole('button', { name: 'Tháng trước' }).click();
  await sent;
  await page.getByRole('button', { name: 'Tháng sau' }).click();
  await expect(rowOf(page, 'Trà đá')).toBeVisible();
  await slow;
  // Chờ thêm một nhịp để kết quả cũ có cơ hội hiện lên nếu code sai
  await page.waitForTimeout(300);
  await expect(rowOf(page, 'Trà đá')).toBeVisible();
  await expect(table(page)).not.toContainText('Pizza');
});

test('ví đôi: có cột người trả; hai người trùng tên vẫn hiện đủ dòng tổng', async ({ page }) => {
  const { wallet, partner } = await createCouple('trung-ten');
  user.user.name = partner.user.name;
  await user.user.save();
  await seed([['Ăn uống', 300000, 'của tôi', `${THIS_MONTH}-01`]], { wallet });
  await seed([['Ăn uống', 100000, 'của bạn', `${THIS_MONTH}-01`]], { wallet, payer: partner.user });

  await page.goto('/transactions/excel');
  await page.getByRole('group', { name: 'Chọn ví' }).getByRole('button', { name: 'Chúng mình' }).click();
  await expect(table(page)).toContainText('Người trả');
  await expect(rowOf(page, 'Tổng cộng')).toContainText('400.000đ');
  const shares = rowOf(page, 'đã trả');
  await expect(shares).toHaveCount(2);
  await expect(shares.first()).toContainText('300.000đ');
  await expect(shares.last()).toContainText('100.000đ');

  const waiting = page.waitForEvent('download');
  await downloadButton(page).click();
  const rows = await readSheet(await (await waiting).path());
  expect(rows[0][0]).toBe(dayjs().format('[Chi chung tháng] MM/YYYY'));

  await page.getByRole('group', { name: 'Chọn ví' }).getByRole('button', { name: 'Cá nhân' }).click();
  await expect(page.getByText('Tháng này chưa có khoản nào')).toBeVisible();
});

test('mất mạng: xem thì có nút tải lại, tải file thì báo lỗi rồi thử lại được', async ({ page }) => {
  await seed([['Ăn uống', 71000, 'Pizza', `${THIS_MONTH}-01`]]);
  await page.route('**/export/preview?*', (route) => route.abort());
  await page.goto('/transactions/excel');
  await expect(page.getByText('Không có kết nối mạng')).toBeVisible();
  await expect(downloadButton(page)).toBeDisabled();
  await page.unroute('**/export/preview?*');
  await page.getByRole('button', { name: 'Tải lại' }).click();
  await expect(rowOf(page, 'Pizza')).toBeVisible();

  await page.route('**/export?*', (route) => route.abort());
  await downloadButton(page).click();
  await expect(page.getByText('Không có kết nối mạng')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Đã tải' })).toHaveCount(0);
  await page.unroute('**/export?*');
  const waiting = page.waitForEvent('download');
  await page.locator('main .ant-btn-primary').click();
  await waiting;
});

test('bấm Tải xuống hai lần liền chỉ tải một file', async ({ page }) => {
  await seed([['Ăn uống', 71000, 'Pizza', `${THIS_MONTH}-01`]]);
  let requests = 0;
  await page.route('**/export?*', async (route) => {
    requests += 1;
    await new Promise((resolve) => setTimeout(resolve, 1000));
    await route.continue();
  });
  await page.goto('/transactions/excel');
  await expect(rowOf(page, 'Pizza')).toBeVisible();
  await downloadButton(page).dblclick();
  await expect(page.getByRole('button', { name: 'Đã tải' })).toBeVisible();
  expect(requests).toBe(1);
});

const sizes = [
  [320, 568],
  [390, 844],
  [768, 1024],
  [1024, 768],
  [1280, 600],
  [1440, 900],
];
for (const [width, height] of sizes) {
  test(`${width}x${height}: chỉ bảng cuộn, tiêu đề đứng yên, số lớn không tràn ô`, async ({ page }) => {
    await seed([
      ['Lương', 999_999_999_999, 'g'.repeat(200), `${THIS_MONTH}-01`],
      ['Ăn uống', 999_999_999_999, 'Rất nhiều tiền', `${THIS_MONTH}-01`],
      ...Array.from({ length: 40 }, () => ['Khác', 1000, '', `${THIS_MONTH}-01`]),
    ]);
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/transactions/excel');
    await expect(rowOf(page, 'Rất nhiều tiền')).toBeVisible();
    await expectNoScroll(page, 'trang');
    await expect(downloadButton(page)).toBeInViewport({ ratio: 1 });

    const overflowing = await table(page)
      .locator('td, th')
      .evaluateAll((cells) => cells.filter((cell) => cell.scrollWidth > cell.clientWidth + 1).map((cell) => cell.textContent));
    expect(overflowing).toEqual([]);

    // Cuộn bằng bàn phím tới dòng cuối, tiêu đề cột vẫn còn
    await page.getByRole('group', { name: 'Bảng tính' }).focus();
    await page.keyboard.press('End');
    await expect(rowOf(page, 'Còn lại').getByText('Còn lại (thu trừ chi)')).toBeInViewport();
    await expect(table(page).getByRole('columnheader', { name: 'Ngày' })).toBeInViewport();
  });
}
