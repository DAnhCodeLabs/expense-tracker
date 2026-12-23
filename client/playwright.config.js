import { existsSync } from 'node:fs';
import path from 'node:path';
import { defineConfig } from '@playwright/test';

const root = path.join(import.meta.dirname, '..');

// Dùng đúng database và khóa của ứng dụng đang chạy trên máy
process.loadEnvFile(path.join(root, 'server/.env'));

// Bật thêm một server của chính code này ở cổng khác, vì test cuối cùng cố ý đăng nhập sai
// tới khi bị chặn. Nếu dùng chung server với npm run dev thì bạn cũng bị chặn 15 phút
const API_URL = 'http://127.0.0.1:5001';
const WEB_URL = 'http://localhost:5174';

// npm run test:xem: hiện cửa sổ trình duyệt và làm chậm lại để xem được từng thao tác
const isVisible = process.env.XEM === '1';

// Dùng trình duyệt có sẵn trên Windows, không phải tải thêm: Brave, nếu không có thì Edge
const BRAVE = 'C:/Program Files/BraveSoftware/Brave-Browser/Application/brave.exe';
const browser = existsSync(BRAVE) ? { executablePath: BRAVE } : { channel: 'msedge' };

const OUT_DIR = '--outDir ../.local/client-build';

export default defineConfig({
  testDir: 'tests',
  outputDir: path.join(root, '.local/test-results'),
  // Chạy lần lượt và không thử lại: các test dùng chung một server có giới hạn số lần đăng nhập
  workers: 1,
  retries: 0,
  timeout: isVisible ? 90_000 : 30_000,
  forbidOnly: true,
  reporter: 'list',
  use: {
    baseURL: WEB_URL,
    headless: !isVisible,
    launchOptions: { ...browser, slowMo: isVisible ? 350 : 0 },
    locale: 'vi-VN',
    viewport: { width: 1280, height: 800 },
    screenshot: 'only-on-failure',
  },
  webServer: [
    {
      command: 'node server/index.js',
      cwd: root,
      url: `${API_URL}/api/health`,
      env: { PORT: '5001' },
    },
    {
      // Test bản build, giống bản sẽ chạy thật
      command: `npx vite build client ${OUT_DIR} --emptyOutDir && npx vite preview client ${OUT_DIR} --port 5174`,
      cwd: root,
      url: WEB_URL,
      env: { API_URL },
    },
  ],
});
