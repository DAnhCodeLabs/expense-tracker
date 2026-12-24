import path from 'node:path';
import express from 'express';

const DIST = path.join(import.meta.dirname, '..', '..', 'client', 'dist');

// Phục vụ bản build của React, để giao diện và API cùng một địa chỉ. Đặt sau mọi API
export function serveClient(app, root = DIST) {
  // Tên file trong assets đổi theo nội dung nên trình duyệt giữ lại được lâu dài
  app.use('/assets', express.static(path.join(root, 'assets'), { immutable: true, maxAge: '1y' }));
  // File cũ đã mất sau khi cập nhật thì báo 404, không trả nhầm trang HTML
  app.use('/assets', (req, res) => res.sendStatus(404));
  app.use(express.static(root, { index: false }));
  // Mọi địa chỉ còn lại do React Router xử lý
  app.get('/{*path}', (req, res) => res.sendFile('index.html', { root }));
}
