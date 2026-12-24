import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import bcrypt from 'bcryptjs';
import request from 'supertest';
import { app } from '../app.js';
import { createSession } from '../middlewares/auth.js';
import Session from '../models/Session.js';
import User from '../models/User.js';
import { useDatabase } from './database.js';

const data = useDatabase();

const OLD = 'mat-khau-cu-123';
const NEW = 'mat-khau-moi-456';

const change = (token, currentPassword, newPassword) =>
  request(app).put('/api/auth/password').set('Cookie', `token=${token}`).send({ currentPassword, newPassword });
const me = (token) => request(app).get('/api/auth/me').set('Cookie', `token=${token}`);
const login = (password) => request(app).post('/api/auth/login').send({ email: an.user.email, password });

// Mỗi test có một người dùng mới
let an;
let count = 0;
beforeEach(async () => {
  count += 1;
  an = await data.createUser(`an-${count}`);
  await User.updateOne({ _id: an.user._id }, { passwordHash: await bcrypt.hash(OLD, 4) });
});

test('đổi xong: mật khẩu mới vào được, mật khẩu cũ thì không', async () => {
  const res = await change(an.token, OLD, NEW);
  assert.equal(res.status, 204);
  assert.equal((await login(OLD)).status, 401);
  assert.equal((await login(NEW)).status, 200);
});

test('thiết bị đang dùng vẫn đăng nhập, thiết bị khác phải đăng nhập lại, người khác không sao', async () => {
  const other = await createSession(an.user._id);
  const binh = await data.createUser(`binh-${count}`);
  await change(an.token, OLD, NEW);
  assert.equal((await me(an.token)).status, 200);
  assert.equal((await me(other)).status, 401);
  assert.equal((await me(binh.token)).status, 200);
  assert.equal(await Session.countDocuments({ userId: an.user._id }), 1);
});

test('sai mật khẩu hiện tại: báo lỗi, không đổi gì, thiết bị khác vẫn đăng nhập', async () => {
  const other = await createSession(an.user._id);
  const res = await change(an.token, 'sai-mat-khau', NEW);
  assert.equal(res.status, 403);
  assert.deepEqual(res.body, { message: 'Mật khẩu hiện tại không đúng' });
  assert.equal((await me(other)).status, 200);
  assert.equal((await login(OLD)).status, 200);
});

test('mật khẩu mới không hợp lệ thì báo lỗi rõ ràng', async () => {
  const cases = [
    [OLD, 'ngan', 'Mật khẩu cần ít nhất 8 ký tự'],
    [OLD, 'ạ'.repeat(30), 'Mật khẩu quá dài'],
    [OLD, OLD, 'Mật khẩu mới phải khác mật khẩu hiện tại'],
    ['', NEW, 'Hãy nhập mật khẩu hiện tại'],
    [undefined, NEW, 'Hãy nhập mật khẩu hiện tại'],
    [{ $ne: '' }, NEW, 'Hãy nhập mật khẩu hiện tại'],
    [OLD, { $set: 1 }, 'Hãy nhập mật khẩu'],
  ];
  for (const [current, next, message] of cases) {
    const res = await change(an.token, current, next);
    assert.equal(res.status, 400, message);
    assert.deepEqual(res.body, { message });
  }
  assert.equal((await login(OLD)).status, 200);
});

test('chưa đăng nhập thì không đổi được', async () => {
  assert.equal((await change('', OLD, NEW)).status, 401);
});

test('hai lần đổi tới cùng lúc: chỉ một lần được nhận', async () => {
  const results = await Promise.all([change(an.token, OLD, NEW), change(an.token, OLD, 'mat-khau-khac-789')]);
  assert.deepEqual(results.map((res) => res.status).sort(), [204, 403]);
});

test('mật khẩu mới được băm, không lưu nguyên chữ', async () => {
  await change(an.token, OLD, NEW);
  const { passwordHash } = await User.findById(an.user._id).select('+passwordHash');
  assert.match(passwordHash, /^\$2/);
  assert.ok(await bcrypt.compare(NEW, passwordHash));
});

test('thử sai mật khẩu hiện tại quá 10 lần thì bị chặn', async () => {
  for (let i = 1; i <= 10; i++) assert.equal((await change(an.token, `sai-${i}`, NEW)).status, 403, `lần ${i}`);
  assert.equal((await change(an.token, OLD, NEW)).status, 429);
});
