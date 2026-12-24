import { expect } from '@playwright/test';
import bcrypt from 'bcryptjs';
import { createSession } from '../../server/middlewares/auth.js';
import User from '../../server/models/User.js';
import { expectNoScroll, test, useDatabase } from './helpers.js';

const data = useDatabase();

const OLD = 'mat-khau-cu-123';
const NEW = 'mat-khau-moi-456';

let user;
let count = 0;
test.beforeEach(async ({ context, baseURL }) => {
  count += 1;
  user = await data.createUser(`nguoi-${count}`);
  await User.updateOne({ _id: user.user._id }, { passwordHash: await bcrypt.hash(OLD, 4) });
  await context.addCookies([{ name: 'token', value: user.token, url: baseURL, httpOnly: true }]);
});

const dialog = (page) => page.getByRole('dialog', { name: 'Đổi mật khẩu' });
const field = (page, name) => dialog(page).getByLabel(name, { exact: true });
const submit = (page) => dialog(page).getByRole('button', { name: 'Đổi mật khẩu' }).click();

async function open(page) {
  await page.goto('/');
  await page.getByRole('button', { name: 'Tài khoản' }).click();
  await page.getByRole('menuitem', { name: 'Đổi mật khẩu' }).click();
  await expect(field(page, 'Mật khẩu hiện tại')).toBeFocused();
}

async function fill(page, current, next, confirm = next) {
  await field(page, 'Mật khẩu hiện tại').fill(current);
  await field(page, 'Mật khẩu mới').fill(next);
  await field(page, 'Nhập lại mật khẩu mới').fill(confirm);
}

const isPassword = async (password) => {
  const { passwordHash } = await User.findById(user.user._id).select('+passwordHash');
  return bcrypt.compare(password, passwordHash);
};

test('đổi mật khẩu: máy này vẫn đăng nhập, máy khác về trang đăng nhập', async ({ page, browser, baseURL }) => {
  // Máy khác có phiên riêng. Không đăng nhập qua trang, vì auth.spec.js đã làm trang đó bị chặn
  const otherContext = await browser.newContext({ baseURL, locale: 'vi-VN' });
  const token = await createSession(user.user._id);
  await otherContext.addCookies([{ name: 'token', value: token, url: baseURL, httpOnly: true }]);
  const other = await otherContext.newPage();
  await other.goto('/');
  await expect(other.getByRole('heading', { name: /^Chào/ })).toBeVisible();

  await open(page);
  await fill(page, OLD, NEW);
  await submit(page);
  await expect(page.getByText('Đã đổi mật khẩu')).toBeVisible();
  await expect(dialog(page)).toBeHidden();
  expect(await isPassword(NEW)).toBe(true);
  await page.reload();
  await expect(page.getByRole('heading', { name: /^Chào/ })).toBeVisible();

  await other.getByRole('link', { name: 'Giao dịch' }).click();
  await expect(other).toHaveURL('/login');
  await otherContext.close();
});

test('nhập sai: báo ngay dưới từng ô, chưa gửi gì', async ({ page }) => {
  let requests = 0;
  await page.route('**/api/auth/password', (route) => {
    requests += 1;
    return route.continue();
  });
  await open(page);
  await submit(page);
  await expect(dialog(page).getByText('Hãy nhập mật khẩu hiện tại')).toBeVisible();
  await expect(dialog(page).getByText('Hãy nhập mật khẩu mới')).toBeVisible();
  await fill(page, OLD, 'ngan', 'khac');
  await submit(page);
  await expect(dialog(page).getByText('Mật khẩu cần ít nhất 8 ký tự')).toBeVisible();
  await expect(dialog(page).getByText('Hai lần nhập chưa giống nhau')).toBeVisible();
  await fill(page, OLD, OLD);
  await submit(page);
  await expect(dialog(page).getByText('Mật khẩu mới phải khác mật khẩu hiện tại')).toBeVisible();
  expect(requests).toBe(0);
});

test('sai mật khẩu hiện tại hoặc mất mạng: báo lỗi, giữ chữ đã nhập, sửa lại thì đổi được', async ({ page }) => {
  await open(page);
  await fill(page, 'sai-mat-khau', NEW);
  await submit(page);
  await expect(dialog(page).getByText('Mật khẩu hiện tại không đúng')).toBeVisible();
  await expect(field(page, 'Mật khẩu mới')).toHaveValue(NEW);

  await field(page, 'Mật khẩu hiện tại').fill(OLD);
  await page.route('**/api/auth/password', (route) => route.abort());
  await submit(page);
  await expect(page.getByText('Không có kết nối mạng')).toBeVisible();
  await page.unroute('**/api/auth/password');
  await submit(page);
  await expect(dialog(page)).toBeHidden();
  expect(await isPassword(NEW)).toBe(true);
});

test('hủy rồi mở lại thì các ô trống; nhấn Enter hai lần chỉ gửi một lần', async ({ page }) => {
  await open(page);
  await fill(page, OLD, NEW);
  await dialog(page).getByRole('button', { name: 'Hủy' }).click();
  await expect(dialog(page)).toBeHidden();
  expect(await isPassword(OLD)).toBe(true);

  let requests = 0;
  await page.route('**/api/auth/password', async (route) => {
    requests += 1;
    await new Promise((resolve) => setTimeout(resolve, 400));
    await route.continue();
  });
  await open(page);
  await expect(field(page, 'Mật khẩu hiện tại')).toHaveValue('');
  await fill(page, OLD, NEW);
  await page.keyboard.press('Enter');
  await page.keyboard.press('Enter');
  await expect(dialog(page)).toBeHidden();
  expect(requests).toBe(1);
});

for (const [width, height] of [
  [320, 568],
  [375, 667],
  [1280, 600],
]) {
  test(`${width}x${height}: hộp thoại vừa màn hình kể cả khi đủ báo lỗi`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await open(page);
    await fill(page, '', 'ngan', 'khac');
    await submit(page);
    await expect(dialog(page).getByText('Hai lần nhập chưa giống nhau')).toBeVisible();
    await expect(dialog(page).getByRole('button', { name: 'Hủy' })).toBeInViewport({ ratio: 1 });
    await expect(field(page, 'Mật khẩu hiện tại')).toBeInViewport({ ratio: 1 });
    await expectNoScroll(page, 'hộp thoại');
  });
}
