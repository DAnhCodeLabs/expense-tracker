import assert from 'node:assert/strict';
import { test } from 'node:test';
import request from 'supertest';
import { app } from '../app.js';
import Category from '../models/Category.js';
import User from '../models/User.js';
import Wallet from '../models/Wallet.js';
import { useDatabase } from './database.js';

const data = useDatabase();

const an = { name: 'An', email: data.email('an'), password: 'mat-khau-cua-an' };
const register = (body) => request(app).post('/api/auth/register').send(body);

test('đăng ký xong thì đăng nhập luôn', async () => {
  const res = await register({ ...an, name: '  An  ', email: `  ${an.email.toUpperCase()} ` });
  assert.equal(res.status, 201);
  // So khớp toàn bộ để chắc chắn không lộ thêm trường nào, như passwordHash
  assert.deepEqual(res.body, { name: 'An', email: an.email });

  const [cookie] = res.headers['set-cookie'];
  assert.match(cookie, /HttpOnly/);
  assert.match(cookie, /SameSite=Lax/);
  assert.match(cookie, /Max-Age=604800/);

  const me = await request(app).get('/api/auth/me').set('Cookie', cookie);
  assert.equal(me.status, 200);
  assert.deepEqual(me.body, { name: 'An', email: an.email });
});

test('mật khẩu được băm bằng bcrypt', async () => {
  const user = await User.findOne({ email: an.email }).select('+passwordHash');
  assert.match(user.passwordHash, /^\$2[aby]\$10\$/);
});

test('có sẵn một ví cá nhân với đúng 10 danh mục', async () => {
  const user = await User.findOne({ email: an.email });
  const wallets = await Wallet.find({ members: user._id });
  assert.equal(wallets.length, 1);
  assert.equal(wallets[0].type, 'personal');
  assert.equal(wallets[0].inviteCode, undefined);

  const namesOf = async (type) =>
    (await Category.find({ walletId: wallets[0]._id, type })).map((category) => category.name).sort();
  assert.deepEqual(
    await namesOf('expense'),
    ['Ăn uống', 'Đi lại', 'Nhà ở', 'Học tập', 'Giải trí', 'Sức khỏe', 'Khác'].sort(),
  );
  assert.deepEqual(await namesOf('income'), ['Lương', 'Trợ cấp', 'Thu khác'].sort());
});

test('không đăng ký trùng email, kể cả khi viết hoa', async () => {
  const res = await register({ ...an, email: an.email.toUpperCase() });
  assert.equal(res.status, 409);
  assert.equal(res.body.message, 'Email này đã được đăng ký');
  assert.equal(await User.countDocuments({ email: an.email }), 1);
});

const invalidCases = [
  ['mật khẩu 7 ký tự', { password: '1234567' }, 'Mật khẩu cần ít nhất 8 ký tự'],
  // 25 ký tự nhưng mỗi ký tự chiếm 3 byte, tổng 75 byte
  ['mật khẩu quá 72 byte', { password: 'ệ'.repeat(25) }, 'Mật khẩu quá dài'],
  ['tên chỉ có khoảng trắng', { name: '   ' }, 'Hãy nhập tên'],
  ['email sai dạng', { email: 'khong-phai-email' }, 'Email không hợp lệ'],
];
for (const [name, change, message] of invalidCases) {
  test(`từ chối ${name}`, async () => {
    const body = { ...an, email: data.email('moi'), ...change };
    const res = await register(body);
    assert.equal(res.status, 400);
    assert.deepEqual(res.body, { message });
    assert.equal(await User.countDocuments({ email: body.email }), 0);
  });
}

test('hai người cùng đăng ký một email một lúc thì chỉ một người được', async () => {
  const body = { ...an, email: data.email('cung-luc') };
  const results = await Promise.all([register(body), register(body)]);
  assert.deepEqual(results.map((res) => res.status).sort(), [201, 409]);
  assert.equal(await User.countDocuments({ email: body.email }), 1);
});

test('tạo danh mục bị lỗi thì không để lại ví hay danh mục dở dang', async (t) => {
  let walletId;
  const insertMany = Category.insertMany.bind(Category);
  t.mock.method(Category, 'insertMany', async (items) => {
    walletId = items[0].walletId;
    await insertMany(items.slice(0, 3));
    throw new Error('chi tiết nội bộ');
  });
  t.mock.method(console, 'error', () => {});

  const res = await register({ ...an, email: data.email('loi-danh-muc') });
  assert.equal(res.status, 500);
  assert.ok(walletId);
  assert.equal(await User.countDocuments({ email: data.email('loi-danh-muc') }), 0);
  assert.equal(await Wallet.countDocuments({ _id: walletId }), 0);
  assert.equal(await Category.countDocuments({ walletId }), 0);
});

test('tạo ví bị lỗi thì không để lại tài khoản dở dang và không lộ chi tiết lỗi', async (t) => {
  t.mock.method(Wallet, 'create', async () => {
    throw new Error('chi tiết nội bộ');
  });
  t.mock.method(console, 'error', () => {});

  const res = await register({ ...an, email: data.email('loi') });
  assert.equal(res.status, 500);
  assert.deepEqual(res.body, { message: 'Máy chủ gặp lỗi. Hãy thử lại sau' });
  assert.equal(res.headers['set-cookie'], undefined);
  assert.equal(await User.countDocuments({ email: data.email('loi') }), 0);
});
