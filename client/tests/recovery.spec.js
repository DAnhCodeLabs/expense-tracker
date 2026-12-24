import { expect, test as base } from '@playwright/test';
import { test, useDatabase } from './helpers.js';
import Category from '../../server/models/Category.js';
import Transaction from '../../server/models/Transaction.js';
import dayjs from 'dayjs';

const data = useDatabase();

async function login(context, baseURL, name) {
  const user = await data.createUser(name);
  await context.addCookies([{ name: 'token', value: user.token, url: baseURL, httpOnly: true }]);
  return user;
}

// Hai test đầu cố ý gây lỗi JavaScript nên dùng test gốc, không dùng bản tự báo lỗi khi trang có lỗi
base('trang bị lỗi khi hiển thị thì có nút tải lại, không trắng màn hình', async ({ page }) => {
  await page.route('**/api/auth/me', (route) => route.fulfill({ json: {} }));
  await page.goto('/');
  await expect(page.getByText('Trang gặp lỗi')).toBeVisible();

  await page.unroute('**/api/auth/me');
  await page.getByRole('button', { name: 'Tải lại trang' }).click();
  await expect(page).toHaveURL('/login');
});

base('không tải được mã của trang thì có nút tải lại', async ({ page, context, baseURL }) => {
  await login(context, baseURL, 'mat-file');
  await page.route('**/assets/Transactions-*.js', (route) => route.abort());
  await page.goto('/');
  await page.getByRole('link', { name: 'Giao dịch' }).click();
  await expect(page.getByText('Trang gặp lỗi')).toBeVisible();

  await page.unroute('**/assets/Transactions-*.js');
  await page.getByRole('button', { name: 'Tải lại trang' }).click();
  await expect(page.getByRole('button', { name: 'Ghi khoản mới' })).toBeEnabled();
});

test('trình duyệt cũ không có Object.groupBy và toReversed vẫn dùng được', async ({ page, context, baseURL }) => {
  await page.addInitScript(() => {
    delete Object.groupBy;
    delete Array.prototype.toReversed;
  });
  await page.goto('/login');
  await expect(page.getByRole('heading', { name: 'Mừng bạn quay lại' })).toBeVisible();

  const { user, wallet } = await login(context, baseURL, 'may-cu');
  const category = await Category.findOne({ walletId: wallet._id, name: 'Ăn uống' });
  await Transaction.create({
    walletId: wallet._id,
    userId: user._id,
    categoryId: category._id,
    type: 'expense',
    amount: 50000,
    note: 'Phở sáng',
    date: dayjs().format('YYYY-MM-DD'),
  });
  await page.goto('/transactions');
  await expect(page.getByRole('button', { name: 'Phở sáng' })).toBeVisible();
});
