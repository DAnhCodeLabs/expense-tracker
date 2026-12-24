import { expect } from '@playwright/test';
import Category from '../../server/models/Category.js';
import Transaction from '../../server/models/Transaction.js';
import { expectCentered, expectNoScroll, test, useDatabase } from './helpers.js';

const data = useDatabase();

// Mỗi test có một người dùng mới, đã đăng nhập sẵn
let user;
let count = 0;
test.beforeEach(async ({ context, baseURL }) => {
  count += 1;
  user = await data.createUser(`nguoi-${count}`);
  await context.addCookies([{ name: 'token', value: user.token, url: baseURL, httpOnly: true }]);
});

const tile = (page, name) => page.getByRole('listitem').getByRole('button', { name, exact: true });
const dialog = (page) => page.getByRole('dialog');

async function open(page) {
  await page.goto('/categories');
  await expect(tile(page, 'Ăn uống')).toBeVisible();
}

async function choose(page, name, action) {
  await tile(page, name).click();
  await page.getByRole('menuitem', { name: action }).click();
}

async function add(page, name) {
  await tile(page, 'Thêm').click();
  await dialog(page).getByLabel('Tên').fill(name);
  await dialog(page).getByRole('button', { name: 'Thêm' }).click();
}

test('thêm danh mục, tải lại trang vẫn còn', async ({ page }) => {
  await open(page);
  await tile(page, 'Thêm').click();
  await dialog(page).getByLabel('Tên').fill('Trà sữa');
  // Ô chọn thật bị ẩn dưới hình biểu tượng, người dùng bấm vào hình
  await dialog(page).getByTitle('Quà tặng').click();
  await dialog(page).getByRole('button', { name: 'Thêm' }).click();
  await expect(dialog(page)).toBeHidden();
  await expect(tile(page, 'Trà sữa')).toBeVisible();

  await page.reload();
  await expect(tile(page, 'Trà sữa')).toBeVisible();
  const saved = await Category.findOne({ walletId: user.wallet._id, name: 'Trà sữa' });
  expect(saved).toMatchObject({ type: 'expense', icon: 'gift', hidden: false });
});

test('thêm khoản thu thì chuyển sang thẻ khoản thu', async ({ page }) => {
  await open(page);
  await tile(page, 'Thêm').click();
  await dialog(page).getByText('Khoản thu').click();
  await dialog(page).getByLabel('Tên').fill('Tiền thưởng');
  await dialog(page).getByRole('button', { name: 'Thêm' }).click();
  await expect(tile(page, 'Tiền thưởng')).toBeVisible();
  await expect(tile(page, 'Lương')).toBeVisible();
});

test('tên rỗng hoặc trùng thì báo lỗi ngay dưới ô nhập', async ({ page }) => {
  await open(page);
  await add(page, '   ');
  await expect(dialog(page).getByText('Hãy nhập tên danh mục')).toBeVisible();
  await dialog(page).getByLabel('Tên').fill('ăn UỐNG');
  await dialog(page).getByRole('button', { name: 'Thêm' }).click();
  await expect(dialog(page).getByText('Bạn đã có danh mục tên này')).toBeVisible();
});

test('sửa danh mục, không cho đổi loại, mở lại hộp thêm thì trống', async ({ page }) => {
  await open(page);
  await choose(page, 'Đi lại', 'Sửa');
  await expect(dialog(page).getByLabel('Tên')).toHaveValue('Đi lại');
  await expect(dialog(page).getByText('Khoản thu')).toBeHidden();
  await dialog(page).getByLabel('Tên').fill('Xăng xe');
  await dialog(page).getByRole('button', { name: 'Lưu' }).click();
  await expect(tile(page, 'Xăng xe')).toBeVisible();
  await expect(tile(page, 'Đi lại')).toHaveCount(0);

  await tile(page, 'Thêm').click();
  await expect(dialog(page).getByLabel('Tên')).toHaveValue('');

  await page.reload();
  await expect(tile(page, 'Xăng xe')).toBeVisible();
});

test('ẩn, tạo trùng tên đang ẩn, rồi hiện lại', async ({ page }) => {
  await open(page);
  await choose(page, 'Khác', 'Ẩn');
  await expect(tile(page, 'Khác')).toHaveCount(0);

  await page.reload();
  await expect(tile(page, 'Ăn uống')).toBeVisible();
  await expect(tile(page, 'Khác')).toHaveCount(0);

  await add(page, 'khác');
  await expect(dialog(page).getByText('Danh mục này đang ẩn')).toBeVisible();
  await dialog(page).getByRole('button', { name: 'Hủy' }).click();
  await expect(dialog(page)).toBeHidden();

  await page.getByRole('button', { name: 'Khác' }).click();
  await expect(tile(page, 'Khác')).toBeVisible();
});

test('xóa: hỏi trước, giữ lại được, xóa thật thì mất hẳn', async ({ page }) => {
  await open(page);
  await choose(page, 'Giải trí', 'Xóa');
  await dialog(page).getByRole('button', { name: 'Giữ lại' }).click();
  await expect(dialog(page)).toBeHidden();
  await expect(tile(page, 'Giải trí')).toBeVisible();

  await choose(page, 'Giải trí', 'Xóa');
  await dialog(page).getByRole('button', { name: 'Xóa' }).click();
  await expect(tile(page, 'Giải trí')).toHaveCount(0);
  await page.reload();
  await expect(tile(page, 'Ăn uống')).toBeVisible();
  await expect(tile(page, 'Giải trí')).toHaveCount(0);
});

test('xóa danh mục đang có giao dịch thì gợi ý ẩn', async ({ page }) => {
  const category = await Category.findOne({ walletId: user.wallet._id, name: 'Ăn uống' });
  await Transaction.create({
    walletId: user.wallet._id,
    userId: user.user._id,
    categoryId: category._id,
    type: 'expense',
    amount: 50000,
    date: '2026-12-31',
  });
  await open(page);
  await choose(page, 'Ăn uống', 'Xóa');
  await dialog(page).getByRole('button', { name: 'Xóa' }).click();
  await expect(page.getByRole('dialog', { name: 'đang có giao dịch' })).toBeVisible();
  await page.getByRole('button', { name: 'Ẩn danh mục' }).click();
  await expect(tile(page, 'Ăn uống')).toHaveCount(0);
  await expect(page.getByText('Đã ẩn, chạm để hiện lại')).toBeVisible();
  expect((await Category.findById(category._id)).hidden).toBe(true);
});

test('chỉ dùng bàn phím vẫn thêm được', async ({ page }) => {
  await open(page);
  await tile(page, 'Thêm').focus();
  await page.keyboard.press('Enter');
  await expect(dialog(page).getByLabel('Tên')).toBeFocused();
  await page.keyboard.type('Thú cưng');
  await page.keyboard.press('Enter');
  await expect(tile(page, 'Thú cưng')).toBeVisible();
});

test('nhấn Enter hai lần liền chỉ gửi một yêu cầu', async ({ page }) => {
  let requests = 0;
  await page.route('**/api/categories', async (route) => {
    requests += 1;
    await new Promise((resolve) => setTimeout(resolve, 1000));
    await route.continue();
  });
  await open(page);
  await tile(page, 'Thêm').click();
  await dialog(page).getByLabel('Tên').fill('Một lần');
  await page.keyboard.press('Enter');
  await page.keyboard.press('Enter');
  await expect(tile(page, 'Một lần')).toBeVisible();
  expect(requests).toBe(1);
});

test('bấm Thêm liên tiếp chỉ gửi một yêu cầu', async ({ page }) => {
  let requests = 0;
  await page.route('**/api/categories', async (route) => {
    requests += 1;
    await new Promise((resolve) => setTimeout(resolve, 1000));
    await route.continue();
  });
  await open(page);
  await tile(page, 'Thêm').click();
  await dialog(page).getByLabel('Tên').fill('Một lần');
  await dialog(page).getByRole('button', { name: 'Thêm' }).dblclick();
  await expect(tile(page, 'Một lần')).toBeVisible();
  expect(requests).toBe(1);
});

test('người tắt hiệu ứng vẫn mở được menu', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page);
  await choose(page, 'Khác', 'Ẩn');
  await expect(tile(page, 'Khác')).toHaveCount(0);

  await tile(page, 'Thêm').click();
  await expect(dialog(page).getByLabel('Tên')).toBeFocused();
});

test('tải danh sách bị lỗi thì có nút tải lại', async ({ page }) => {
  await page.route('**/api/wallets', (route) => route.abort());
  await page.goto('/categories');
  await expect(page.getByText('Không có kết nối mạng')).toBeVisible();
  await page.unroute('**/api/wallets');
  await page.getByRole('button', { name: 'Tải lại' }).click();
  await expect(tile(page, 'Ăn uống')).toBeVisible();
});

test('ẩn mà mất mạng thì báo lỗi, danh mục vẫn còn', async ({ page }) => {
  await open(page);
  await page.route('**/api/categories/*', (route) => route.abort());
  await choose(page, 'Khác', 'Ẩn');
  await expect(page.getByText('Không có kết nối mạng')).toBeVisible();
  await expect(tile(page, 'Khác')).toBeVisible();
});

test('hết phiên đăng nhập khi đang dùng thì về trang đăng nhập', async ({ page, context }) => {
  await open(page);
  await context.clearCookies();
  await choose(page, 'Khác', 'Ẩn');
  await expect(page).toHaveURL('/login');
});

test('chuyển trang bằng menu, tiêu đề không nhảy khi đổi loại', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page);
  const heading = page.getByRole('heading', { name: 'Danh mục' });
  const before = await heading.boundingBox();
  await page.getByText('Khoản thu').click();
  await expect(tile(page, 'Lương')).toBeVisible();
  expect(await heading.boundingBox()).toEqual(before);

  await page.getByRole('link', { name: 'Tổng quan' }).click();
  await expect(page).toHaveURL('/');
  await page.getByRole('link', { name: 'Danh mục' }).click();
  await expect(page).toHaveTitle('Danh mục | Quản lý chi tiêu');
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
  test(`${width}x${height}: vừa một màn hình, căn giữa, hộp thoại không bị cắt`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await open(page);
    await expectNoScroll(page, 'danh sách');
    await expect(tile(page, 'Thêm')).toBeInViewport({ ratio: 1 });
    // Danh mục có sẵn phải vừa khung. Dư dù 2px cũng làm hiện thanh cuộn, bóp hẹp các ô trên máy tính
    const extraHeight = await page
      .getByRole('main')
      .getByRole('list')
      .evaluate((list) => list.parentElement.scrollHeight - list.parentElement.clientHeight);
    expect(extraHeight).toBe(0);

    await expectCentered(page, page.getByRole('main').getByRole('list'));

    await tile(page, 'Thêm').click();
    await expect(dialog(page).getByText('Thêm danh mục')).toBeInViewport({ ratio: 1 });
    await expect(dialog(page).getByRole('button', { name: 'Thêm' })).toBeInViewport({ ratio: 1 });
    await expectNoScroll(page, 'hộp thoại');
    await expectCentered(page, dialog(page));
    await dialog(page).getByRole('button', { name: 'Hủy' }).click();
    await expect(dialog(page)).toBeHidden();

    await choose(page, 'Khác', 'Xóa');
    await expectCentered(page, dialog(page));
    await dialog(page).getByRole('button', { name: 'Xóa' }).click();
    await expectCentered(page, page.locator('.ant-message-notice', { hasText: 'Đã xóa "Khác"' }));
  });
}

test('nhiều danh mục và tên rất dài: trang không cuộn, chữ không tràn khỏi thẻ', async ({ page }) => {
  const names = ['Nghiêngnghiêngnghiêngnghiêngng', ...Array.from({ length: 24 }, (_, i) => `Mục ${i}`)];
  await Category.insertMany(
    names.map((name) => ({ walletId: user.wallet._id, name, type: 'expense', icon: 'other' })),
  );
  await page.setViewportSize({ width: 375, height: 667 });
  await open(page);
  await expectNoScroll(page, 'nhiều danh mục');

  await tile(page, 'Thêm').scrollIntoViewIfNeeded();
  await expect(tile(page, 'Thêm')).toBeInViewport({ ratio: 1 });

  const overflowing = await page.getByRole('listitem').getByRole('button').evaluateAll((buttons) =>
    buttons
      .filter((button) => {
        const text = document.createRange();
        text.selectNodeContents(button);
        return text.getBoundingClientRect().width > button.getBoundingClientRect().width + 1;
      })
      .map((button) => button.textContent),
  );
  expect(overflowing).toEqual([]);
});
