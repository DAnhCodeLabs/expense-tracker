import assert from 'node:assert/strict';
import { test } from 'node:test';
import request from 'supertest';
import { app } from '../app.js';
import { MODELS } from './data.js';
import { useDatabase } from './database.js';

useDatabase();

test('health báo server và database đang chạy', async () => {
  const res = await request(app).get('/api/health');
  assert.equal(res.status, 200);
  assert.deepEqual(res.body, { server: 'ok', database: 'ok' });
});

test('index trong database khớp với khai báo trong model', async () => {
  for (const model of MODELS) {
    await model.init();
    assert.deepEqual(await model.diffIndexes(), { toDrop: [], toCreate: [] }, model.modelName);
  }
});

test('API không tồn tại trả 404 dạng JSON', async () => {
  const res = await request(app).get('/api/khong-co');
  assert.equal(res.status, 404);
  assert.deepEqual(res.body, { message: 'Không tìm thấy API này' });
});

test('có header bảo mật và không khoe đang dùng Express', async () => {
  const { headers } = await request(app).get('/api/health');
  assert.equal(headers['x-content-type-options'], 'nosniff');
  assert.ok(headers['content-security-policy']);
  assert.equal(headers['x-powered-by'], undefined);
});

test('JSON sai cú pháp trả lỗi 400', async () => {
  const res = await request(app).post('/api/auth/login').type('json').send('{sai');
  assert.equal(res.status, 400);
  assert.deepEqual(res.body, { message: 'Dữ liệu gửi lên không hợp lệ' });
});

test('không gửi gì cả thì trả lỗi 400, không làm hỏng server', async () => {
  const res = await request(app).post('/api/auth/login');
  assert.equal(res.status, 400);
  assert.deepEqual(res.body, { message: 'Dữ liệu gửi lên không hợp lệ' });
});

// Để cuối cùng vì sau test này mọi lần đăng nhập đều bị chặn
test('cho thử đúng 10 lần, lần thứ 11 bị chặn', async () => {
  const login = () => request(app).post('/api/auth/login').send({});
  // Test ngay phía trên đã dùng 1 lần. JSON sai cú pháp bị từ chối trước khi tính lượt
  for (let used = 2; used <= 10; used++) {
    assert.equal((await login()).status, 400, `lần ${used}`);
  }
  const blocked = await login();
  assert.equal(blocked.status, 429);
  assert.match(blocked.body.message, /quá nhiều lần/);
  // Chỉ chặn đăng ký và đăng nhập, không chặn người đang dùng ứng dụng
  assert.equal((await request(app).get('/api/auth/me')).status, 401);
});
