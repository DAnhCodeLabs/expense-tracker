import { expect } from '@playwright/test';
import { expectNoScroll, test, useDatabase } from './helpers.js';

const data = useDatabase();

const an = { name: 'Minh An', email: data.email('an'), password: 'mat-khau-cua-an-1' };

const submitButton = (page) => page.locator('button[type="submit"]');

async function fillLogin(page, { email, password }) {
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Mật khẩu').fill(password);
}

async function fillRegister(page, { name, email, password }) {
  await page.getByLabel('Tên của bạn').fill(name);
  await fillLogin(page, { email, password });
}

async function login(page) {
  await page.goto('/login');
  await fillLogin(page, an);
  await submitButton(page).click();
  await expect(page.getByRole('heading', { name: `Chào ${an.name}!` })).toBeVisible();
}

test.describe('luồng thật với server', () => {
  test('đăng ký xong vào trang chính, tải lại trang vẫn còn đăng nhập', async ({ page, context }) => {
    await page.goto('/register');
    await fillRegister(page, an);
    await submitButton(page).click();

    await expect(page.getByRole('heading', { name: 'Chào Minh An!' })).toBeVisible();
    await expect(page).toHaveURL('/');

    const token = (await context.cookies()).find((cookie) => cookie.name === 'token');
    expect(token).toMatchObject({ httpOnly: true, sameSite: 'Lax' });

    await page.reload();
    await expect(page.getByRole('heading', { name: 'Chào Minh An!' })).toBeVisible();

    await page.goto('/login');
    await expect(page).toHaveURL('/');
  });

  test('đăng ký trùng email thì báo lỗi và giữ lại những gì đã nhập', async ({ page }) => {
    await page.goto('/register');
    await fillRegister(page, an);
    await submitButton(page).click();

    await expect(page.getByRole('alert')).toContainText('Email này đã được đăng ký');
    await expect(page).toHaveURL('/register');
    await expect(page.getByLabel('Tên của bạn')).toHaveValue(an.name);
    await expect(page.getByLabel('Email')).toHaveValue(an.email);
    await expect(submitButton(page)).toBeEnabled();
  });

  test('sai mật khẩu thì báo lỗi, sửa lại cho đúng thì vào được', async ({ page }) => {
    await page.goto('/login');
    await fillLogin(page, { ...an, password: 'sai-mat-khau' });
    await submitButton(page).click();
    await expect(page.getByRole('alert')).toContainText('Email hoặc mật khẩu không đúng');

    await page.getByLabel('Mật khẩu').fill(an.password);
    await page.getByLabel('Mật khẩu').press('Enter');
    await expect(page.getByRole('heading', { name: 'Chào Minh An!' })).toBeVisible();
  });

  test('đăng xuất: hỏi lại trước, chọn ở lại hoặc mất mạng thì vẫn đăng nhập', async ({ page }) => {
    await login(page);
    const logout = page.getByRole('button', { name: 'Đăng xuất', exact: true });
    const dialog = page.getByRole('dialog', { name: 'Đăng xuất?' });
    await logout.click();
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button', { name: 'Ở lại' }).click();
    await expect(dialog).toBeHidden();

    await page.route('**/api/auth/logout', (route) => route.abort());
    await logout.click();
    await dialog.getByRole('button', { name: 'Đăng xuất' }).click();
    await expect(page.getByText('Không có kết nối mạng')).toBeVisible();
    await expect(dialog).toBeHidden();
    await page.reload();
    await expect(page.getByRole('heading', { name: 'Chào Minh An!' })).toBeVisible();
  });

  test('đăng xuất thì về trang đăng nhập và không quay lại được', async ({ page, context }) => {
    await login(page);
    await page.getByRole('button', { name: 'Đăng xuất' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Đăng xuất' }).click();
    await expect(page).toHaveURL('/login');
    await expect(page.getByRole('dialog')).toBeHidden();
    expect((await context.cookies()).some((cookie) => cookie.name === 'token')).toBe(false);

    await page.goto('/');
    await expect(page).toHaveURL('/login');
  });

  test('bấm gửi liên tiếp chỉ gửi một yêu cầu', async ({ page }) => {
    let requests = 0;
    await page.route('**/api/auth/login', async (route) => {
      requests += 1;
      await new Promise((resolve) => setTimeout(resolve, 500));
      await route.continue();
    });
    await page.goto('/login');
    await fillLogin(page, an);
    await submitButton(page).dblclick();
    await expect(page.getByRole('heading', { name: 'Chào Minh An!' })).toBeVisible();
    expect(requests).toBe(1);
  });
});

test.describe('kiểm tra dữ liệu trên form', () => {
  // Form sai thì không được gửi gì lên server
  let requests;
  test.beforeEach(async ({ page }) => {
    requests = [];
    page.on('request', (request) => {
      if (request.method() === 'POST') requests.push(request.url());
    });
  });
  test.afterEach(() => {
    expect(requests).toEqual([]);
  });

  test('đăng nhập: bỏ trống', async ({ page }) => {
    await page.goto('/login');
    await submitButton(page).click();
    await expect(page.getByText('Hãy nhập email')).toBeVisible();
    await expect(page.getByText('Hãy nhập mật khẩu')).toBeVisible();
  });

  test('đăng ký: bỏ trống', async ({ page }) => {
    await page.goto('/register');
    await submitButton(page).click();
    await expect(page.getByText('Hãy nhập tên')).toBeVisible();
    await expect(page.getByText('Hãy nhập email')).toBeVisible();
    await expect(page.getByText('Hãy nhập mật khẩu')).toBeVisible();
  });

  test('đăng ký: chưa gửi thì chưa báo lỗi, gửi rồi thì lỗi mất ngay khi sửa đúng', async ({ page }) => {
    await page.goto('/register');
    await fillRegister(page, { name: '   ', email: 'sai', password: '1234567' });
    await page.getByLabel('Email').focus();
    await expect(page.getByText('Email không hợp lệ')).toHaveCount(0);

    await submitButton(page).click();
    await expect(page.getByText('Hãy nhập tên')).toBeVisible();
    await expect(page.getByText('Email không hợp lệ')).toBeVisible();
    await expect(page.getByText('Mật khẩu cần ít nhất 8 ký tự')).toBeVisible();

    await page.getByLabel('Email').fill(an.email);
    await expect(page.getByText('Email không hợp lệ')).toHaveCount(0);
  });

  test('đăng ký: thanh đo độ mạnh mật khẩu', async ({ page }) => {
    await page.goto('/register');
    const password = page.getByLabel('Mật khẩu');
    const levels = [
      ['1234567', 'Ít nhất 8 ký tự'],
      ['12345678', 'Mật khẩu yếu'],
      ['matkhau1', 'Mật khẩu khá'],
      ['matkhaurấtdài', 'Mật khẩu khá'],
      ['mat-khau-dai-1', 'Mật khẩu mạnh'],
    ];
    for (const [value, text] of levels) {
      await password.fill(value);
      await expect(page.getByText(text, { exact: true })).toBeVisible();
    }
  });

  test('hiện và ẩn mật khẩu', async ({ page }) => {
    await page.goto('/login');
    const password = page.getByLabel('Mật khẩu');
    await password.fill('bi-mat');
    await expect(password).toHaveAttribute('type', 'password');
    await page.locator('.ant-input-password-icon').click();
    await expect(password).toHaveAttribute('type', 'text');
    await expect(password).toHaveValue('bi-mat');
  });
});

test.describe('chuyển trang', () => {
  test('chưa đăng nhập thì mọi địa chỉ đều về trang đăng nhập', async ({ page }) => {
    for (const path of ['/', '/khong-co-trang-nay']) {
      await page.goto(path);
      await expect(page).toHaveURL('/login');
    }
    await expect(page).toHaveTitle('Đăng nhập | Quản lý chi tiêu');
  });

  test('chuyển qua lại giữa đăng nhập và đăng ký', async ({ page }) => {
    await page.goto('/login');
    await page.getByRole('link', { name: 'Đăng ký' }).click();
    await expect(page).toHaveURL('/register');
    await expect(page).toHaveTitle('Đăng ký | Quản lý chi tiêu');
    await expect(page.getByRole('link', { name: 'Đăng ký' })).toHaveAttribute('aria-current', 'page');

    await page.goBack();
    await expect(page.getByRole('heading', { name: 'Mừng bạn quay lại' })).toBeVisible();
  });
});

test.describe('khi mạng hoặc server có vấn đề', () => {
  test('không hỏi được server thì có nút tải lại, và tải lại là dùng được', async ({ page }) => {
    await page.route('**/api/auth/me', (route) => route.abort());
    await page.goto('/');
    await expect(page.getByText('Không có kết nối mạng')).toBeVisible();

    await page.unroute('**/api/auth/me');
    await page.getByRole('button', { name: 'Tải lại trang' }).click();
    await expect(page).toHaveURL('/login');
  });

  const failures = [
    ['mất mạng', (route) => route.abort(), 'Không có kết nối mạng'],
    ['server trả trang lỗi', (route) => route.fulfill({ status: 502, body: '<html>' }), 'Máy chủ gặp lỗi'],
  ];
  for (const [name, fail, message] of failures) {
    test(`đăng nhập khi ${name} thì báo lỗi và gửi lại được`, async ({ page }) => {
      await page.route('**/api/auth/login', fail);
      await page.goto('/login');
      await fillLogin(page, an);
      await submitButton(page).click();
      await expect(page.getByRole('alert')).toContainText(message);
      await expect(submitButton(page)).toBeEnabled();
    });
  }
});

test.describe('bản xem trước', () => {
  // Đóng băng đồng hồ. Nếu để nó tự chạy, expect sẽ chờ tới lúc ví đổi ngược lại rồi báo đạt
  async function openWithFrozenClock(page) {
    await page.clock.install({ time: '2026-01-01T00:00:00' });
    await page.goto('/login');
    await page.clock.pauseAt('2026-01-01T00:00:05');
    return page.getByRole('region', { name: 'Bản xem trước với số liệu minh họa' });
  }

  // Kiểm tra mỗi 5 giây, ngắn hơn chu kỳ 6 giây, để không bỏ sót lần đổi ví nào
  async function expectToStayPersonal(page, preview) {
    for (let i = 0; i < 4; i++) {
      await page.clock.runFor(5000);
      await expect(preview).toContainText('1.240.000đ');
    }
  }

  test('tự đổi ví sau 6 giây, bấm chọn thì dừng', async ({ page }) => {
    const preview = await openWithFrozenClock(page);
    await expect(preview).toContainText('1.240.000đ');

    await page.clock.runFor(6500);
    await expect(preview).toContainText('1.040.000đ');
    await expect(preview).toContainText('Bình cần gửi An 190.000đ');

    await preview.getByText('Cá nhân', { exact: true }).click();
    await expect(preview).toContainText('1.240.000đ');
    await expectToStayPersonal(page, preview);
  });

  test('người dùng tắt hiệu ứng thì không tự đổi và không có animation', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const preview = await openWithFrozenClock(page);
    await expectToStayPersonal(page, preview);
    const running = await page.evaluate(
      () => document.getAnimations().filter((animation) => animation.playState === 'running').length,
    );
    expect(running).toBe(0);
  });
});

test.describe('mọi cỡ màn hình', () => {
  const sizes = [
    [320, 568],
    [360, 640],
    [375, 667],
    [375, 812],
    [412, 915],
    [768, 1024],
    [1024, 768],
    [1280, 600],
    [1366, 650],
    [1440, 900],
    [1920, 1080],
  ];

  for (const [width, height] of sizes) {
    for (const path of ['/login', '/register']) {
      test(`${path} ở ${width}x${height} vừa một màn hình, kể cả khi có lỗi`, async ({ page }) => {
        await page.setViewportSize({ width, height });
        await page.emulateMedia({ reducedMotion: 'reduce' });
        await page.route('**/api/auth/{login,register}', (route) =>
          route.fulfill({ status: 409, json: { message: 'Email này đã được đăng ký' } }),
        );
        await page.goto(path);
        await expect(submitButton(page)).toBeInViewport({ ratio: 1 });
        await expectNoScroll(page, 'form trống');

        await submitButton(page).click();
        await expect(page.getByText('Hãy nhập mật khẩu')).toBeVisible();
        await expect(submitButton(page)).toBeInViewport({ ratio: 1 });
        await expectNoScroll(page, 'lỗi ở các ô');

        if (path === '/register') await page.getByLabel('Tên của bạn').fill(an.name);
        await fillLogin(page, an);
        await submitButton(page).click();
        await expect(page.getByRole('alert').first()).toBeInViewport({ ratio: 1 });
        await expect(page.getByText('Hãy nhập mật khẩu')).toHaveCount(0);
        await expectNoScroll(page, 'lỗi từ server');
      });
    }

    test(`phần giới thiệu ở ${width}x${height} được căn giữa`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.goto('/login');
      const panel = await page.locator('aside').boundingBox();
      const center = { x: panel.x + panel.width / 2, y: panel.y + panel.height / 2 };

      const pattern = await page.locator('aside svg[viewBox="-100 -100 200 200"]').first().boundingBox();
      expect(Math.abs(pattern.x + pattern.width / 2 - center.x)).toBeLessThanOrEqual(1);
      expect(Math.abs(pattern.y + pattern.height / 2 - center.y)).toBeLessThanOrEqual(1);

      // Chỉ xét những phần đang hiện, vì màn hình thấp ẩn bớt phần phụ
      const parts = page.locator('aside p:text-is("Tiền của mình, và tiền của chúng mình"), aside section > div');
      for (const part of await parts.all()) {
        const box = await part.boundingBox();
        if (!box) continue;
        expect(Math.abs(box.x + box.width / 2 - center.x)).toBeLessThanOrEqual(1);
        expect(box.y).toBeGreaterThanOrEqual(panel.y);
        expect(box.y + box.height).toBeLessThanOrEqual(panel.y + panel.height);
      }
    });
  }

  test('điện thoại: hai thẻ không nhảy vị trí khi chuyển trang', async ({ page }) => {
    for (const [width, height] of [[320, 568], [375, 667], [390, 844]]) {
      await page.setViewportSize({ width, height });
      await page.goto('/login');
      const before = await page.getByRole('navigation').boundingBox();
      await page.getByRole('link', { name: 'Đăng ký' }).click();
      await expect(page).toHaveURL('/register');
      expect(await page.getByRole('navigation').boundingBox()).toEqual(before);
    }
  });
});

// Để cuối cùng vì sau test này mọi lần đăng nhập đều bị chặn
test('thử quá nhiều lần thì hiện thông báo đợi', async ({ page }) => {
  await page.goto('/login');
  await fillLogin(page, { ...an, password: 'sai-mat-khau' });
  const tooMany = page.getByText('Bạn thử quá nhiều lần');
  for (let i = 0; i < 11 && !(await tooMany.isVisible()); i++) {
    const response = page.waitForResponse('**/api/auth/login');
    await submitButton(page).click();
    await response;
    await expect(submitButton(page)).not.toHaveClass(/ant-btn-loading/);
  }
  await expect(tooMany).toBeVisible();
});
