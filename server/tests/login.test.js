import assert from 'node:assert/strict';
import { before, test } from 'node:test';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { app } from '../app.js';
import { createSession } from '../middlewares/auth.js';
import Session from '../models/Session.js';
import User from '../models/User.js';
import { useDatabase } from './database.js';

const data = useDatabase();

const an = { name: 'An', email: data.email('an'), password: 'mat-khau-cua-an' };
const post = (path, body) => request(app).post(`/api/auth/${path}`).send(body);
const me = (token) => request(app).get('/api/auth/me').set('Cookie', token ? `token=${token}` : '');

let userId;
let sessionId;
before(async () => {
  await post('register', an);
  userId = (await User.findOne({ email: an.email })).id;
  sessionId = (await Session.findOne({ userId })).id;
});

test('đăng nhập đúng, email viết hoa hay thừa khoảng trắng vẫn được', async () => {
  const res = await post('login', { email: ` ${an.email.toUpperCase()} `, password: an.password });
  assert.equal(res.status, 200);
  assert.deepEqual(res.body, { name: an.name, email: an.email });
  assert.match(res.headers['set-cookie'][0], /^token=.+HttpOnly/);
});

test('sai email và sai mật khẩu báo lỗi giống nhau, không cấp cookie', async () => {
  const wrongPassword = await post('login', { ...an, password: 'sai-mat-khau' });
  const wrongEmail = await post('login', { ...an, email: data.email('khong-co') });
  for (const res of [wrongPassword, wrongEmail]) {
    assert.equal(res.status, 401);
    assert.deepEqual(res.body, { message: 'Email hoặc mật khẩu không đúng' });
    assert.equal(res.headers['set-cookie'], undefined);
  }
});

test('mật khẩu phân biệt chữ hoa chữ thường', async () => {
  const res = await post('login', { ...an, password: an.password.toUpperCase() });
  assert.equal(res.status, 401);
});

test('không nhận câu truy vấn MongoDB thay cho email hay mật khẩu', async () => {
  assert.equal((await post('login', { ...an, email: { $gt: '' } })).status, 400);
  assert.equal((await post('login', { ...an, password: { $ne: '' } })).status, 400);
});

test('đăng xuất thì cookie bị xóa, chưa đăng nhập cũng không lỗi', async () => {
  const res = await post('logout');
  assert.equal(res.status, 204);
  assert.match(res.headers['set-cookie'][0], /^token=;.*Expires=Thu, 01 Jan 1970/);
});

test('đăng xuất thì token cũ hết dùng được, thiết bị khác vẫn đăng nhập', async () => {
  const [phone, laptop] = [await createSession(userId), await createSession(userId)];
  assert.equal((await me(phone)).status, 200);
  await post('logout').set('Cookie', `token=${phone}`);
  assert.equal((await me(phone)).status, 401);
  assert.equal((await me(laptop)).status, 200);
});

test('token giả hoặc của người khác không đăng xuất giùm được ai', async () => {
  const token = await createSession(userId);
  const session = jwt.decode(token).sessionId;
  await post('logout').set('Cookie', `token=${jwt.sign({ userId, sessionId: session }, 'khoa-khac')}`);
  assert.equal((await me(token)).status, 200);
});

test('phiên hết hạn được đánh dấu để MongoDB tự xóa', async () => {
  const session = await Session.findById(sessionId);
  const days = (session.expiresAt - Date.now()) / (24 * 60 * 60 * 1000);
  assert.ok(days > 6.9 && days <= 7);
  const [, options] = Session.schema.indexes().find(([fields]) => fields.expiresAt);
  assert.equal(options.expireAfterSeconds, 0);
});

test('email không tồn tại cũng mất thời gian như email có thật', async () => {
  // Đo thẳng phần so mật khẩu: nếu bỏ qua bước này thì chỉ mất vài mili giây
  const time = async (email) => {
    const start = performance.now();
    await post('login', { email, password: 'sai-mat-khau' });
    return performance.now() - start;
  };
  const real = Math.min(await time(an.email), await time(an.email));
  const missing = Math.min(await time(data.email('khong-co-1')), await time(data.email('khong-co-2')));
  assert.ok(missing > real / 2, `có thật ${real}ms, không có ${missing}ms`);
});

test('token hợp lệ thì vào được', async () => {
  const res = await me(await createSession(userId));
  assert.equal(res.status, 200);
  assert.equal(res.body.email, an.email);
});

test('không có token hoặc token không đáng tin thì không vào được', async () => {
  const badTokens = {
    'không có': '',
    'không phải JWT': 'token-gia-mao',
    'ký bằng khóa khác': jwt.sign({ userId, sessionId }, 'khoa-khac'),
    'đã hết hạn': jwt.sign({ userId, sessionId }, process.env.JWT_SECRET, { expiresIn: -1 }),
    'không có chữ ký': jwt.sign({ userId, sessionId }, '', { algorithm: 'none' }),
    'không có phiên': jwt.sign({ userId }, process.env.JWT_SECRET),
    'phiên của người khác': jwt.sign(
      { userId, sessionId: jwt.decode((await data.createUser('nguoi-khac')).token).sessionId },
      process.env.JWT_SECRET,
    ),
  };
  for (const [reason, token] of Object.entries(badTokens)) {
    const res = await me(token);
    assert.equal(res.status, 401, reason);
    assert.deepEqual(res.body, { message: 'Bạn cần đăng nhập' }, reason);
  }
});

test('tài khoản đã bị xóa thì token cũ không dùng được', async () => {
  const { user, token } = await data.createUser('sap-xoa');
  assert.equal((await me(token)).status, 200);
  await User.deleteOne({ _id: user._id });
  assert.equal((await me(token)).status, 401);
});
