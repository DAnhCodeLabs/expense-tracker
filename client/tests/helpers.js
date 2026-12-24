import { expect, test as base } from '@playwright/test';
import mongoose from 'mongoose';
import { createTestData } from '../../server/tests/data.js';

// Mọi test đều thất bại nếu trang có lỗi JavaScript
export const test = base.extend({
  page: async ({ page }, use) => {
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('console', (message) => {
      // Trình duyệt tự ghi dòng "Failed to load resource" khi API trả 401, 409; đó không phải lỗi code
      const isFailedRequest = message.text().startsWith('Failed to load resource');
      if (message.type() === 'error' && !isFailedRequest) errors.push(message.text());
    });
    await use(page);
    expect(errors).toEqual([]);
  },
});

// Kết nối database test, chạy xong thì xóa đúng những gì file test này đã tạo
export function useDatabase() {
  const data = createTestData();
  test.beforeAll(() => mongoose.connect(process.env.MONGODB_URI));
  test.afterAll(async () => {
    await data.clean();
    await mongoose.disconnect();
  });
  return data;
}

export async function expectNoScroll(page, state) {
  const extra = await page.evaluate(() => {
    const { scrollWidth, clientWidth, scrollHeight, clientHeight } = document.documentElement;
    return { ngang: scrollWidth - clientWidth, doc: scrollHeight - clientHeight };
  });
  expect(extra, state).toEqual({ ngang: 0, doc: 0 });
}

// Phần tử nằm giữa vùng nội dung theo chiều ngang, không tính menu bên trái
export async function expectCentered(page, locator) {
  const main = await page.getByRole('main').boundingBox();
  // Thử lại vài lần vì hộp thoại có thể đang chạy hiệu ứng mở
  await expect(async () => {
    const box = await locator.boundingBox();
    expect(Math.abs(box.x + box.width / 2 - (main.x + main.width / 2))).toBeLessThanOrEqual(1);
  }).toPass({ timeout: 5000 });
}

// Mở menu tài khoản rồi chọn Đăng xuất. Sau đó trang hỏi lại để xác nhận
export async function clickLogout(page) {
  await page.getByRole('button', { name: 'Tài khoản' }).click();
  await page.getByRole('menuitem', { name: 'Đăng xuất' }).click();
}
