import { expect } from '@playwright/test';
import dayjs from 'dayjs';
import Budget from '../../server/models/Budget.js';
import Category from '../../server/models/Category.js';
import Transaction from '../../server/models/Transaction.js';
import { test, useDatabase } from './helpers.js';

const data = useDatabase();

// Điện thoại: menu nằm ngay dưới danh sách, dòng nào tràn khỏi khung cuộn sẽ đè lên menu
test.use({ viewport: { width: 375, height: 667 } });

let user;
let count = 0;
test.beforeEach(async ({ context, baseURL }) => {
  count += 1;
  user = await data.createUser(`nguoi-${count}`);
  await context.addCookies([{ name: 'token', value: user.token, url: baseURL, httpOnly: true }]);
});

// Tạo đủ nhiều để danh sách phải cuộn, xen kẽ thu và chi
async function seedTransactions() {
  const categories = await Category.find({ walletId: user.wallet._id });
  const byType = (type) => categories.find((item) => item.type === type);
  await Transaction.insertMany(
    Array.from({ length: 16 }, (_, index) => {
      const category = byType(index % 2 ? 'income' : 'expense');
      return {
        walletId: user.wallet._id,
        userId: user.user._id,
        categoryId: category._id,
        type: category.type,
        amount: 10_000,
        note: `khoản ${index}`,
        date: dayjs().format('YYYY-MM-DD'),
      };
    }),
  );
}

// Giữ lại câu trả lời của API tới khi gọi hàm trả về, để biết chính xác lúc danh sách đổi
async function hold(page, url, method = 'GET') {
  let release;
  const released = new Promise((resolve) => (release = resolve));
  await page.route(url, async (route) => {
    if (route.request().method() === method) await released;
    await route.continue();
  });
  return release;
}

const slides = (page) =>
  page.evaluate(() => document.getAnimations().filter(({ id }) => id === 'slide').length);

// Làm chậm mọi hiệu ứng để chắc chắn còn đang chạy khi kiểm tra
async function slowDown(page) {
  const devtools = await page.context().newCDPSession(page);
  await devtools.send('Animation.enable');
  await devtools.send('Animation.setPlaybackRate', { playbackRate: 0.02 });
}

// Chụp menu trước và trong lúc danh sách chuyển động: phải giống hệt nhau
async function expectMenuUntouched(page, release, changed) {
  const menu = page.getByRole('navigation');
  // Chờ nền sáng của menu trượt xong, hộp thoại đóng hẳn
  await page.waitForTimeout(800);
  const before = await menu.screenshot();
  await slowDown(page);
  release();
  await changed();
  await page.waitForTimeout(300);
  const during = await menu.screenshot();
  await test.info().attach('menu', { body: during, contentType: 'image/png' });
  expect(during.equals(before), 'menu bị đè trong lúc chuyển động').toBe(true);
}

test('mở trang giao dịch: danh sách không tràn lên menu', async ({ page }) => {
  await seedTransactions();
  await page.goto('/');
  const release = await hold(page, '**/api/transactions?*');
  await page.getByRole('link', { name: 'Giao dịch' }).click();
  await expect(page).toHaveTitle(/Giao dịch/);
  await expectMenuUntouched(page, release, () =>
    expect(page.getByText('khoản 15')).toBeAttached(),
  );
});

test('lọc giao dịch: các dòng trượt mà không tràn lên menu', async ({ page }) => {
  await seedTransactions();
  await page.goto('/transactions');
  await expect(page.getByText('khoản 15')).toBeAttached();
  const release = await hold(page, '**/api/transactions?*');
  await page.locator('main .ant-segmented').getByText('Chi', { exact: true }).click();
  await expectMenuUntouched(page, release, () =>
    expect(page.getByText('khoản 15')).not.toBeAttached(),
  );
  expect(await slides(page)).toBeGreaterThan(0);
});

test('đặt hạn mức: các dòng trượt mà không tràn lên menu', async ({ page }) => {
  await page.goto('/budgets');
  const list = page.getByRole('region', { name: 'Danh sách ngân sách' });
  await list.getByRole('button', { name: 'Nhà ở' }).click();
  const dialog = page.getByRole('dialog', { name: 'Đặt hạn mức' });
  await dialog.getByLabel('Hạn mức mỗi tháng').fill('90000');
  const release = await hold(page, '**/api/budgets?*');
  await dialog.getByRole('button', { name: 'Lưu' }).click();
  await expect(dialog).toBeHidden();
  await expectMenuUntouched(page, release, () => expect(list).toContainText('0đ / 90.000đ'));
  expect(await slides(page)).toBeGreaterThan(0);
  // Dòng đang trượt phải nhìn thấy được, không bị hiệu ứng xuất hiện làm mờ
  const moved = list.getByRole('listitem').filter({ hasText: '90.000đ' });
  await expect(moved).toHaveCSS('opacity', '1');
});

test('ẩn danh mục: các ô trượt mà không tràn lên menu', async ({ page }) => {
  await Category.insertMany(
    Array.from({ length: 24 }, (_, index) => ({
      walletId: user.wallet._id,
      name: `Thêm ${index}`,
      type: 'expense',
      icon: 'other',
    })),
  );
  await page.goto('/categories');
  await page.getByRole('button', { name: 'Ăn uống' }).click();
  const release = await hold(page, '**/api/categories/*', 'PUT');
  await page.getByRole('menuitem', { name: 'Ẩn' }).click();
  await expectMenuUntouched(page, release, () =>
    expect(page.getByText('Đã ẩn "Ăn uống"')).toBeAttached(),
  );
  expect(await slides(page)).toBeGreaterThan(0);
});

// Hạn mức lớn để số "Được tiêu" dài hơn hẳn hai số còn lại
async function seedBudget() {
  const category = await Category.findOne({ walletId: user.wallet._id, type: 'expense' });
  const month = dayjs().format('YYYY-MM');
  await Budget.create({ walletId: user.wallet._id, categoryId: category._id, month, limit: 3_370_000 });
}

// Các dòng chữ đang nhìn thấy trong thẻ và vị trí của chúng
const visibleTexts = (card) =>
  card.locator('p').evaluateAll((items) =>
    items
      .filter((item) => item.checkVisibility({ visibilityProperty: true }))
      .map((item) => {
        const range = document.createRange();
        range.selectNodeContents(item);
        const { x, y } = range.getBoundingClientRect();
        return { text: item.textContent, x: Math.round(x), y: Math.round(y) };
      }),
  );

// Trước đây thẻ tổng hiện lên, biến mất rồi hiện lại khi số liệu về, trông như bị giật
for (const [link, region, listName, url] of [
  ['Giao dịch', 'Tổng kết tháng', 'Danh sách giao dịch', '**/api/transactions?*'],
  ['Ngân sách', 'Tổng ngân sách', 'Danh sách ngân sách', '**/api/budgets?*'],
]) {
  test(`mở trang ${link}: số liệu về thì thẻ tổng không hiện lại, chữ và danh sách không nhảy`, async ({ page }) => {
    await seedTransactions();
    await seedBudget();
    await page.goto('/');
    const release = await hold(page, url);
    await page.getByRole('link', { name: link }).click();
    const card = page.getByRole('region', { name: region });
    const list = page.getByRole('region', { name: listName });
    await card.evaluate((element) => {
      element.dataset.same = 'yes';
      return Promise.all(element.getAnimations().map((animation) => animation.finished));
    });
    await expect(card.getByText('0đ').first()).toBeHidden();
    const before = await list.boundingBox();
    const labels = await visibleTexts(card);
    release();
    await expect(list).toHaveAttribute('aria-busy', 'false');
    await expect(card.getByText(/đ$/).first()).toBeVisible();
    await expect(card).toHaveAttribute('data-same', 'yes');
    expect(await list.boundingBox()).toEqual(before);
    // Chữ đã hiện từ trước phải đứng yên, dù số thật dài hơn nhiều so với lúc chờ
    expect(labels.length).toBeGreaterThan(0);
    expect(await visibleTexts(card)).toEqual(expect.arrayContaining(labels));
  });
}

test('các hiệu ứng xuất hiện chỉ đổi vị trí và độ mờ, không bắt điện thoại tính lại bố cục', async ({ page }) => {
  await seedTransactions();
  await page.goto('/');
  await slowDown(page);
  for (const link of ['Giao dịch', 'Ngân sách', 'Danh mục']) {
    await page.getByRole('link', { name: link }).click();
    // Chờ đúng trang mới, để không nhầm với danh sách của trang trước
    await expect(page).toHaveTitle(new RegExp(`^${link}`));
    await expect(page.locator('[data-slide]').first()).toBeAttached();
    const properties = await page.evaluate(() => {
      const inMain = document.getAnimations().filter(({ effect }) => effect.target?.closest('main [data-slide], main section'));
      const names = inMain.flatMap(({ effect }) => effect.getKeyframes().flatMap(Object.keys));
      return [...new Set(names)].filter((name) => !['offset', 'computedOffset', 'easing', 'composite'].includes(name));
    });
    expect(properties).toContain('transform');
    expect(properties.filter((name) => /width|height|top|left|margin|padding/i.test(name))).toEqual([]);
  }
});

test('ngân sách còn dư: thanh tổng không mang màu cảnh báo trong lúc tải', async ({ page }) => {
  await seedBudget();
  await page.goto('/');
  const release = await hold(page, '**/api/budgets?*');
  await page.getByRole('link', { name: 'Ngân sách' }).click();
  const bar = page.getByRole('region', { name: 'Tổng ngân sách' }).locator('.animate-fill > span');
  const color = () => bar.evaluate((element) => getComputedStyle(element).backgroundColor);
  await expect(bar).toBeAttached();
  const loading = await color();
  release();
  await expect(page.getByRole('region', { name: 'Tổng ngân sách' })).toContainText('3.370.000đ');
  await page.waitForTimeout(800);
  expect(loading).toBe(await color());
});

test('cuộn danh sách: dòng ngày đang ghim che hẳn giao dịch phía dưới', async ({ page }) => {
  await seedTransactions();
  await page.goto('/transactions');
  const list = page.getByRole('region', { name: 'Danh sách giao dịch' });
  await expect(list.getByText('khoản 15')).toBeAttached();
  await page.waitForTimeout(1000);
  const day = list.getByRole('heading', { name: /Hôm nay/ });
  // Bỏ hai góc bo tròn của khung, chỉ so phần giữa
  const { x, y, width, height } = await day.boundingBox();
  const clip = { x: x + 30, y: y + 2, width: width - 60, height: height - 4 };
  const before = await page.screenshot({ clip });
  for (const top of [30, 55, 80]) {
    await list.evaluate((element, value) => (element.scrollTop = value), top);
    expect((await page.screenshot({ clip })).equals(before), `cuộn ${top}px`).toBe(true);
  }
});
