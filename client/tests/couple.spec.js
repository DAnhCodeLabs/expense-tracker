import { expect } from '@playwright/test';
import dayjs from 'dayjs';
import Budget from '../../server/models/Budget.js';
import Category from '../../server/models/Category.js';
import Settlement from '../../server/models/Settlement.js';
import Transaction from '../../server/models/Transaction.js';
import Wallet from '../../server/models/Wallet.js';
import { expectNoScroll, test, useDatabase } from './helpers.js';

const data = useDatabase();

const TODAY = dayjs().format('YYYY-MM-DD');

// Mỗi test có một cặp mới. page luôn là màn hình của an
let an;
let binh;
let count = 0;
test.beforeEach(async ({ context, baseURL }) => {
  count += 1;
  an = await data.createUser(`An ${count}`);
  binh = await data.createUser(`Bình ${count}`);
  await login(context, baseURL, an);
});

const login = (context, baseURL, { token }) =>
  context.addCookies([{ name: 'token', value: token, url: baseURL, httpOnly: true }]);

// Tạo sẵn ví đôi trong database. hasLeft: Bình đã rời ví
async function connect({ hasLeft = false } = {}) {
  const members = hasLeft ? [an.user._id] : [an.user._id, binh.user._id];
  const leftMember = hasLeft ? binh.user._id : undefined;
  const wallet = await Wallet.create({ type: 'couple', members, leftMember });
  await Category.insertMany(
    [['Ăn uống', 'coffee'], ['Nhà ở', 'home']].map(([name, icon]) => ({ walletId: wallet._id, name, icon, type: 'expense' })),
  );
  return wallet;
}

async function pay(wallet, { user }, amount, note = '', name = 'Ăn uống') {
  const category = await Category.findOne({ walletId: wallet._id, name });
  const values = { walletId: wallet._id, userId: user._id, categoryId: category._id, type: 'expense' };
  await Transaction.create({ ...values, amount, note, date: TODAY });
}

const switchTo = (page, name) => page.getByRole('group', { name: 'Chọn ví' }).getByRole('button', { name }).click();
const debt = (page) => page.getByRole('region', { name: 'Ai cần gửi ai' });
const history = (page) => page.getByRole('region', { name: 'Lịch sử gửi tiền' });
const dialog = (page) => page.getByRole('dialog');
async function openCouple(page, path = '/') {
  await page.goto(path);
  await switchTo(page, 'Chúng mình');
}

test('mời, nhập mã, hai màn hình cùng vào ví chung; ví cá nhân không đổi', async ({ page, browser, baseURL }) => {
  await openCouple(page);
  await page.getByRole('button', { name: 'Tạo ví chung' }).click();
  const label = await page.getByLabel(/^Mã mời [A-Z0-9]{6}$/).getAttribute('aria-label');
  const code = label.slice(-6);

  const otherContext = await browser.newContext({ baseURL, locale: 'vi-VN' });
  await login(otherContext, baseURL, binh);
  const other = await otherContext.newPage();
  await openCouple(other);
  const input = other.getByLabel('Mã mời', { exact: true });
  await expect(other.getByRole('button', { name: 'Kết nối' })).toBeDisabled();
  await input.fill('AAAAAA');
  await other.getByRole('button', { name: 'Kết nối' }).click();
  await expect(other.getByText('Mã không đúng hoặc đã được dùng')).toBeVisible();
  // Dán mã có dấu cách, chữ thường vẫn nhận
  await input.fill(` ${code.slice(0, 3).toLowerCase()} ${code.slice(3)} `);
  await input.press('Enter');
  await expect(other.getByRole('heading', { name: `Bạn và ${an.user.name}` })).toBeVisible();

  // Màn hình đang chờ tự chuyển, không phải tải lại
  await expect(page.getByRole('heading', { name: `Bạn và ${binh.user.name}` })).toBeVisible({ timeout: 10_000 });
  await switchTo(page, 'Cá nhân');
  await expect(page.getByRole('heading', { name: `Chào ${an.user.name}!` })).toBeVisible();
  await otherContext.close();
});

test('hủy lời mời thì về trang kết nối', async ({ page }) => {
  await openCouple(page);
  await page.getByRole('button', { name: 'Tạo ví chung' }).click();
  await page.getByRole('button', { name: 'Hủy lời mời' }).click();
  await expect(page.getByRole('heading', { name: 'Mở ví chung cho hai người' })).toBeVisible();
  expect(await Wallet.countDocuments({ members: an.user._id, type: 'couple' })).toBe(0);
});

test('ghi khoản chi chung, tổng quan tính đúng, tải lại vẫn ở ví đôi', async ({ page }) => {
  const wallet = await connect();
  await pay(wallet, binh, 100_000);
  await openCouple(page, '/transactions');
  await page.getByRole('button', { name: 'Ghi khoản mới' }).click();
  // Ví đôi chỉ ghi khoản chi
  await expect(dialog(page).getByText('Khoản thu')).toHaveCount(0);
  await dialog(page).getByLabel('Số tiền').fill('700001');
  await dialog(page).getByText('Nhà ở', { exact: true }).click();
  await dialog(page).locator('button[type="submit"]').click();
  await expect(page.getByRole('button', { name: /Nhà ở.*Bạn trả/ })).toBeVisible();
  const summary = page.getByRole('region', { name: 'Tổng kết tháng' });
  await expect(summary).toContainText('800.001đ');

  await page.getByRole('link', { name: 'Tổng quan' }).click();
  await expect(debt(page)).toContainText(`${binh.user.name} cần gửi bạn`);
  await expect(debt(page)).toContainText('300.000đ');
  // Người được nợ không có nút ghi nhận
  await expect(page.getByRole('button', { name: 'Ghi nhận đã gửi' })).toHaveCount(0);

  await page.reload();
  await expect(debt(page)).toContainText('300.000đ');
});

test('gửi tiền: điền sẵn số nợ, không gõ quá được, ghi xong hết nợ, xóa thì nợ lại', async ({ page }) => {
  const wallet = await connect();
  await pay(wallet, binh, 500_000);
  await openCouple(page);
  await expect(debt(page)).toContainText(`Bạn cần gửi ${binh.user.name}`);
  await page.getByRole('button', { name: 'Xem cách tính' }).click();
  await expect(page.getByText('Phần của mỗi người')).toBeVisible();
  await page.getByRole('button', { name: 'Xem cách tính' }).click();

  await page.getByRole('button', { name: 'Ghi nhận đã gửi' }).click();
  const amount = dialog(page).getByLabel('Số tiền đã gửi');
  await expect(amount).toBeFocused();
  await expect(amount).toHaveValue('250.000');
  await amount.fill('9000000');
  await amount.blur();
  await expect(amount).toHaveValue('250.000');
  await dialog(page).getByRole('button', { name: 'Ghi nhận' }).click();
  await expect(debt(page)).toContainText('Hai bạn không ai nợ ai');
  await expect(history(page).getByRole('listitem')).toContainText('250.000đ');

  await history(page).getByRole('button', { name: 'Xóa lần gửi này' }).click();
  await dialog(page).getByRole('button', { name: 'Xóa' }).click();
  await expect(debt(page)).toContainText('250.000đ');
  await expect(history(page)).toContainText('Chưa có lần gửi tiền nào');
  expect(await Settlement.countDocuments({ walletId: wallet._id })).toBe(0);
});

test('mất mạng khi ghi nhận: báo lỗi, giữ số đã nhập, gửi lại được', async ({ page }) => {
  const wallet = await connect();
  await pay(wallet, binh, 500_000);
  await openCouple(page);
  await page.getByRole('button', { name: 'Ghi nhận đã gửi' }).click();
  await dialog(page).getByLabel('Số tiền đã gửi').fill('100000');
  await page.route('**/api/settlements', (route) => route.abort());
  await dialog(page).getByRole('button', { name: 'Ghi nhận' }).click();
  await expect(page.getByText('Không có kết nối mạng')).toBeVisible();
  await expect(dialog(page).getByLabel('Số tiền đã gửi')).toHaveValue('100.000');
  await page.unroute('**/api/settlements');
  await dialog(page).getByRole('button', { name: 'Ghi nhận' }).click();
  await expect(debt(page)).toContainText('150.000đ');
});

test('không tải được ví đôi thì có nút tải lại', async ({ page }) => {
  await connect();
  await page.goto('/');
  await page.route('**/api/wallets', (route) => route.abort());
  await switchTo(page, 'Chúng mình');
  await expect(page.getByText('Không có kết nối mạng')).toBeVisible();
  await page.unroute('**/api/wallets');
  await page.getByRole('button', { name: 'Tải lại' }).click();
  await expect(debt(page)).toBeVisible();
});

test('lọc theo người trả; khoản của người kia thì không sửa được', async ({ page }) => {
  const wallet = await connect();
  await pay(wallet, an, 50_000, 'phở của an');
  await pay(wallet, binh, 70_000, 'cơm của bình');
  await openCouple(page, '/transactions');
  await expect(page.getByText('phở của an')).toBeVisible();
  await page.locator('main .ant-segmented').getByText(binh.user.name, { exact: true }).click();
  await expect(page.getByText('phở của an')).toHaveCount(0);
  await page.getByText('cơm của bình').click();
  await expect(page.getByText(`chỉ ${binh.user.name} sửa được`)).toBeVisible();
  await expect(dialog(page)).toHaveCount(0);

  await page.locator('main .ant-segmented').getByText('Bạn', { exact: true }).click();
  await page.getByText('phở của an').click();
  await expect(dialog(page)).toContainText('Sửa giao dịch');
});

test('tải Excel của ví đôi', async ({ page }) => {
  const wallet = await connect();
  await pay(wallet, an, 50_000);
  await openCouple(page, '/transactions');
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Tải Excel' }).click();
  expect((await download).suggestedFilename()).toBe(`giao-dich-${TODAY.slice(0, 7)}.xlsx`);
});

test('ngân sách và danh mục của ví đôi tách khỏi ví cá nhân', async ({ page }) => {
  const wallet = await connect();
  await openCouple(page, '/categories');
  await expect(page.getByText('Khoản thu')).toHaveCount(0);
  await page.getByRole('button', { name: 'Thêm' }).click();
  await dialog(page).getByLabel('Tên').fill('Mèo cưng');
  await dialog(page).getByRole('button', { name: 'Thêm' }).click();
  await expect(page.getByRole('main').getByRole('button', { name: 'Mèo cưng' })).toBeVisible();

  await page.getByRole('link', { name: 'Ngân sách' }).click();
  await page.getByRole('button', { name: 'Mèo cưng' }).click();
  await dialog(page).getByLabel('Hạn mức mỗi tháng').fill('300000');
  await dialog(page).getByRole('button', { name: 'Lưu' }).click();
  await expect(page.getByRole('button', { name: 'Mèo cưng' })).toContainText('0đ / 300.000đ');
  expect(await Budget.countDocuments({ walletId: wallet._id })).toBe(1);

  await switchTo(page, 'Cá nhân');
  await expect(page.getByRole('button', { name: 'Ăn uống' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Mèo cưng' })).toHaveCount(0);
});

test('người kia đã rời: xem lại được mọi trang nhưng không có chỗ nào để ghi', async ({ page }) => {
  const wallet = await connect({ hasLeft: true });
  await pay(wallet, binh, 500_000, 'khoản cũ');
  await openCouple(page);
  await expect(page.getByText(`${binh.user.name} đã rời ví`)).toBeVisible();
  await expect(debt(page)).toContainText('250.000đ');
  await expect(page.getByRole('button', { name: 'Ghi nhận đã gửi' })).toHaveCount(0);

  await page.getByRole('link', { name: 'Giao dịch' }).click();
  await expect(page.getByText('khoản cũ')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Ghi khoản mới' })).toHaveCount(0);
  // Tháng trống cũng không mời ghi
  await page.getByRole('button', { name: 'Tháng trước' }).click();
  await expect(page.getByText('Tháng này chưa có khoản nào')).toBeVisible();
  await expect(page.getByText('Ghi khoản mới')).toHaveCount(0);
  await page.getByRole('link', { name: 'Ngân sách' }).click();
  await expect(page.getByRole('button', { name: 'Nhà ở' })).toBeDisabled();
  await expect(page.getByText('Đặt hạn mức', { exact: true })).toHaveCount(0);
  await expect(page.getByText('Chạm vào một danh mục')).toHaveCount(0);
  await page.getByRole('link', { name: 'Danh mục' }).click();
  await expect(page.getByRole('button', { name: 'Ăn uống' })).toBeDisabled();
  await expect(page.getByRole('button', { name: 'Thêm' })).toHaveCount(0);
});

test('rời ví: hỏi trước, ở lại được, rời thật thì về trang kết nối', async ({ page }) => {
  const wallet = await connect();
  await openCouple(page);
  const openMenu = async () => {
    await page.getByRole('button', { name: 'Tùy chọn ví đôi' }).click();
    await page.getByRole('menuitem', { name: 'Rời ví đôi' }).click();
  };
  await openMenu();
  await dialog(page).getByRole('button', { name: 'Ở lại' }).click();
  await expect(dialog(page)).toBeHidden();
  await expect(debt(page)).toBeVisible();
  await openMenu();
  await dialog(page).getByRole('button', { name: 'Rời ví' }).click();
  await expect(page.getByRole('heading', { name: 'Mở ví chung cho hai người' })).toBeVisible();
  expect((await Wallet.findById(wallet._id)).members.map(String)).toEqual([String(binh.user._id)]);
});

test('đăng xuất rồi người khác đăng nhập thì bắt đầu ở ví cá nhân', async ({ page, context, baseURL }) => {
  await connect();
  await openCouple(page);
  await expect(debt(page)).toBeVisible();
  await page.getByRole('button', { name: 'Đăng xuất' }).click();
  await dialog(page).getByRole('button', { name: 'Đăng xuất' }).click();
  await expect(page).toHaveURL('/login');
  await login(context, baseURL, binh);
  await page.goto('/');
  await expect(page.getByRole('heading', { name: `Chào ${binh.user.name}!` })).toBeVisible();
});

for (const width of [320, 345, 375, 430]) {
  test(`điện thoại rộng ${width}px: chỉ số tháng căn giữa, hai người cân hai bên`, async ({ page }) => {
    const wallet = await connect();
    await pay(wallet, an, 9_545_000);
    await pay(wallet, binh, 2_373_001);
    await page.setViewportSize({ width, height: 800 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await openCouple(page);
    const month = page.getByRole('region', { name: /^Tháng/ });
    await expect(month).toContainText('11.918.001đ');
    // Tâm của từng số tiền so với tâm của khung
    const { x, width: panelWidth } = await month.boundingBox();
    const center = async (text) => {
      const box = await month.getByText(text).first().boundingBox();
      return { x: Math.round(box.x + box.width / 2 - x - panelWidth / 2), y: Math.round(box.y) };
    };
    const total = await center('11.918.001đ');
    const mine = await center('9.545.000đ');
    const partner = await center('2.373.001đ');
    expect(Math.abs(total.x)).toBeLessThanOrEqual(1);
    expect(Math.abs(mine.x + partner.x)).toBeLessThanOrEqual(2);
    expect(mine.y).toBe(partner.y);
    expect(mine.y).toBeGreaterThan(total.y);
  });
}

for (const [width, height] of [
  [320, 568],
  [375, 667],
  [768, 1024],
  [1024, 768],
  [1440, 900],
]) {
  test(`${width}x${height}: tên dài và số cực lớn không làm vỡ trang nào`, async ({ page }) => {
    binh.user.name = 'Nguyễn Hoàng Phương Thảo Nguyên';
    await binh.user.save();
    const wallet = await connect();
    await pay(wallet, binh, 999_999_999_999, 'ghi chú rất dài '.repeat(10));
    await pay(wallet, an, 1);
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await openCouple(page);
    for (const link of ['Giao dịch', 'Ngân sách', 'Danh mục', 'Tổng quan']) {
      await page.getByRole('link', { name: link }).click();
      await expect(page.locator('main [data-slide]').first()).toBeAttached();
      await expectNoScroll(page, link);
      const overflowing = await page.evaluate(() =>
        [...document.querySelectorAll('main section, main li, main button, nav a, [role=group] button')]
          .filter((element) => element.scrollWidth > element.clientWidth + 1)
          .map((element) => element.textContent.slice(0, 40)),
      );
      expect(overflowing, link).toEqual([]);
    }
  });
}
