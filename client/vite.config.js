import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    strictPort: true,
    // Chuyển các lời gọi /api sang backend để giao diện và API cùng một địa chỉ
    proxy: { '/api': process.env.API_URL ?? 'http://127.0.0.1:5000' },
  },
});
