// Những gì chỉ có khi chạy thật: đứng sau proxy, cookie Secure, phục vụ giao diện
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { after, test } from 'node:test';
import express from 'express';
import request from 'supertest';
import { serveClient } from '../utils/serveClient.js';

// app.js và những file nó dùng đọc hai biến này khi được nạp, nên phải đặt trước
process.env.NODE_ENV = 'production';
process.env.TRUST_PROXY = '1';
const { app } = await import('../app.js');
const { useDatabase } = await import('./database.js');

const data = useDatabase();
const an = { name: 'An', email: data.email('an'), password: 'mat-khau-cua-an' };
const post = (path, ip, body) => request(app).post(`/api/auth/${path}`).set('X-Forwarded-For', ip).send(body);

test('cookie đăng nhập chỉ gửi qua HTTPS', async () => {
  const res = await post('register', '203.0.113.1', an);
  assert.equal(res.status, 201);
  assert.match(res.headers['set-cookie'][0], /; Secure/);
});

test('đăng nhập đúng nhiều lần không bị chặn', async () => {
  for (let i = 1; i <= 12; i++) {
    assert.equal((await post('login', '203.0.113.2', an)).status, 200, `lần ${i}`);
  }
});

test('một người thử sai quá nhiều thì chỉ người đó bị chặn', async () => {
  const wrong = { ...an, password: 'sai-mat-khau' };
  for (let i = 1; i <= 10; i++) {
    assert.equal((await post('login', '203.0.113.3', wrong)).status, 401, `lần ${i}`);
  }
  assert.equal((await post('login', '203.0.113.3', wrong)).status, 429);
  assert.equal((await post('login', '203.0.113.3', an)).status, 429);
  assert.equal((await post('login', '203.0.113.4', an)).status, 200);
});

test('dò một tài khoản từ nhiều địa chỉ IP: sau 20 lần thì tài khoản đó bị khóa, người khác không sao', async () => {
  const target = { email: data.email('bi-do'), password: 'sai-mat-khau' };
  for (let i = 1; i <= 20; i++) {
    assert.equal((await post('login', `198.51.100.${i}`, target)).status, 401, `lần ${i}`);
  }
  // Viết hoa hay thêm dấu cách không lách được
  const disguised = { ...target, email: ` ${target.email.toUpperCase()}` };
  assert.equal((await post('login', '198.51.100.30', disguised)).status, 429);
  assert.equal((await post('login', '198.51.100.31', an)).status, 200);
});

test('phục vụ giao diện: trang, file tĩnh, file không còn', async () => {
  const root = mkdtempSync(path.join(tmpdir(), 'client-'));
  after(() => rmSync(root, { recursive: true }));
  mkdirSync(path.join(root, 'assets'));
  writeFileSync(path.join(root, 'index.html'), '<title>Trang</title>');
  writeFileSync(path.join(root, 'assets', 'a.js'), 'let a;');
  const web = express();
  serveClient(web, root);

  for (const url of ['/', '/transactions', '/khong/co/trang']) {
    const res = await request(web).get(url);
    assert.equal(res.status, 200, url);
    assert.match(res.text, /<title>Trang/);
    // Trang HTML phải luôn hỏi lại server, để nhận bản mới sau khi cập nhật
    assert.doesNotMatch(res.headers['cache-control'], /immutable/);
  }
  const script = await request(web).get('/assets/a.js');
  assert.equal(script.status, 200);
  assert.match(script.headers['cache-control'], /immutable/);
  assert.equal((await request(web).get('/assets/cu.js')).status, 404);
});

test('API không tồn tại vẫn trả JSON, không trả trang HTML', async () => {
  const res = await request(app).get('/api/khong-co');
  assert.equal(res.status, 404);
  assert.deepEqual(res.body, { message: 'Không tìm thấy API này' });
});
