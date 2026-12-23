import assert from 'node:assert/strict';
import { before, beforeEach, test } from 'node:test';
import request from 'supertest';
import { app } from '../app.js';
import Category from '../models/Category.js';
import Transaction from '../models/Transaction.js';
import Wallet from '../models/Wallet.js';
import { useDatabase } from './database.js';

const data = useDatabase();

// an và binh là hai người dùng không liên quan tới nhau
let an;
let binh;
before(async () => {
  an = await data.createUser('an');
  binh = await data.createUser('binh');
});

const call = (method, path, { token }, body) =>
  request(app)[method](`/api${path}`).set('Cookie', `token=${token}`).send(body);
const create = (user, body) =>
  call('post', '/categories', user, { walletId: user.wallet.id, type: 'expense', icon: 'gift', ...body });
const find = (id) => Category.findById(id).lean();

// Mỗi test có một danh mục mới của an, tên không trùng nhau
let category;
let count = 0;
beforeEach(async () => {
  count += 1;
  const res = await create(an, { name: `Mục ${count}` });
  assert.equal(res.status, 201);
  category = res.body;
});

test('chỉ thấy ví của mình', async () => {
  const res = await call('get', '/wallets', an);
  assert.equal(res.status, 200);
  assert.deepEqual(res.body, [{ id: an.wallet.id, type: 'personal' }]);
});

test('danh mục có sẵn đúng thứ tự, đủ biểu tượng', async () => {
  const res = await call('get', `/categories?walletId=${binh.wallet.id}`, binh);
  assert.equal(res.status, 200);
  assert.deepEqual(
    res.body.map(({ name, type, icon, hidden }) => [name, type, icon, hidden]),
    [
      ['Ăn uống', 'expense', 'coffee', false],
      ['Đi lại', 'expense', 'car', false],
      ['Nhà ở', 'expense', 'home', false],
      ['Học tập', 'expense', 'book', false],
      ['Giải trí', 'expense', 'play', false],
      ['Sức khỏe', 'expense', 'medicine', false],
      ['Khác', 'expense', 'other', false],
      ['Lương', 'income', 'money', false],
      ['Trợ cấp', 'income', 'gift', false],
      ['Thu khác', 'income', 'wallet', false],
    ],
  );
});

test('thêm danh mục: cắt khoảng trắng, bỏ qua trường không được phép', async () => {
  const res = await create(an, { name: '  Trà sữa  ', hidden: true, _id: data.newId() });
  assert.equal(res.status, 201);
  const { id, ...rest } = res.body;
  assert.deepEqual(rest, { name: 'Trà sữa', type: 'expense', icon: 'gift', hidden: false });
  assert.equal(String((await find(id)).walletId), an.wallet.id);
});

test('không trùng tên trong cùng loại, không phân biệt hoa thường', async () => {
  const res = await create(an, { name: 'ăn UỐNG' });
  assert.equal(res.status, 409);
  assert.equal(res.body.message, 'Bạn đã có danh mục tên này');
  // Khác loại, hoặc khác dấu thì được
  assert.equal((await create(an, { name: 'Ăn uống', type: 'income' })).status, 201);
  assert.equal((await create(an, { name: 'Ăn uông' })).status, 201);
});

test('trùng tên với danh mục đang ẩn thì nhắc hiện lại', async () => {
  const { id, name, icon } = category;
  await call('put', `/categories/${id}`, an, { name, icon, hidden: true });
  const res = await create(an, { name: name.toUpperCase() });
  assert.equal(res.status, 409);
  assert.match(res.body.message, /đang ẩn/);
});

test('hai lần thêm cùng tên một lúc thì chỉ một lần được', async () => {
  const results = await Promise.all([create(an, { name: 'Cùng lúc' }), create(an, { name: 'cùng lúc' })]);
  assert.deepEqual(results.map((res) => res.status).sort(), [201, 409]);
});

const invalidBodies = [
  ['tên rỗng', { name: '   ' }, 'Hãy nhập tên danh mục'],
  ['tên quá 30 ký tự', { name: 'a'.repeat(31) }, 'Tên danh mục tối đa 30 ký tự'],
  ['loại lạ', { type: 'khac' }, 'Hãy chọn khoản chi hoặc khoản thu'],
  ['thiếu biểu tượng', { icon: undefined }, 'Hãy chọn biểu tượng'],
  ['biểu tượng lạ', { icon: '<script>' }, 'Biểu tượng không hợp lệ'],
  ['thiếu ví', { walletId: undefined }, 'Thiếu mã ví'],
  ['câu truy vấn thay cho mã ví', { walletId: { $ne: null } }, 'Thiếu mã ví'],
  ['mã ví sai dạng', { walletId: 'abc' }, 'Dữ liệu gửi lên không hợp lệ'],
];
for (const [reason, body, message] of invalidBodies) {
  test(`thêm: từ chối ${reason}`, async () => {
    const before = await Category.countDocuments({ walletId: an.wallet.id });
    const res = await create(an, { name: 'Hợp lệ', ...body });
    assert.equal(res.status, 400);
    assert.deepEqual(res.body, { message });
    assert.equal(await Category.countDocuments({ walletId: an.wallet.id }), before);
  });
}

test('sửa tên, biểu tượng, ẩn hiện; không đổi được loại', async () => {
  const body = { name: 'Tên mới', icon: 'car', hidden: true, type: 'income', walletId: binh.wallet.id };
  const res = await call('put', `/categories/${category.id}`, an, body);
  assert.equal(res.status, 200);
  const expected = { id: category.id, name: 'Tên mới', icon: 'car', hidden: true, type: 'expense' };
  assert.deepEqual(res.body, expected);
  const saved = await find(category.id);
  assert.equal(saved.type, 'expense');
  assert.equal(String(saved.walletId), an.wallet.id);
});

test('sửa: trùng tên mục khác thì báo lỗi, đổi hoa thường của chính nó thì được', async () => {
  const update = (name) =>
    call('put', `/categories/${category.id}`, an, { name, icon: 'gift', hidden: false });
  assert.equal((await update('ĂN UỐNG')).status, 409);
  assert.equal((await find(category.id)).name, category.name);
  assert.equal((await update(category.name.toUpperCase())).status, 200);
});

test('sửa: thiếu dữ liệu thì từ chối', async () => {
  const res = await call('put', `/categories/${category.id}`, an, { name: 'Tên mới', icon: 'car' });
  assert.equal(res.status, 400);
});

test('xóa danh mục chưa dùng', async () => {
  assert.equal((await call('delete', `/categories/${category.id}`, an)).status, 204);
  assert.equal(await find(category.id), null);
  assert.equal((await call('delete', `/categories/${category.id}`, an)).status, 404);
});

test('không xóa danh mục đang có giao dịch', async () => {
  await Transaction.create({
    walletId: an.wallet._id,
    userId: an.user._id,
    categoryId: category.id,
    type: 'expense',
    amount: 50000,
    date: '2026-12-31',
  });
  const res = await call('delete', `/categories/${category.id}`, an);
  assert.equal(res.status, 409);
  assert.equal(res.body.message, `"${category.name}" đang có giao dịch nên không xóa được`);
  assert.ok(await find(category.id));
});

test('người ngoài không xem, thêm, sửa, xóa được; không biết danh mục có tồn tại hay không', async () => {
  const body = { name: 'Phá', icon: 'car', hidden: true };
  const attempts = [
    call('get', `/categories?walletId=${an.wallet.id}`, binh),
    call('post', '/categories', binh, { ...body, type: 'expense', walletId: an.wallet.id }),
    call('put', `/categories/${category.id}`, binh, body),
    call('delete', `/categories/${category.id}`, binh),
    call('put', `/categories/${data.newId()}`, binh, body),
  ];
  for (const res of await Promise.all(attempts)) {
    assert.equal(res.status, 404);
    assert.deepEqual(res.body, { message: 'Không tìm thấy danh mục' });
  }
  assert.equal((await find(category.id)).name, category.name);
  assert.equal(await Category.countDocuments({ walletId: an.wallet.id, name: 'Phá' }), 0);
});

test('chưa đăng nhập thì mọi API đều từ chối', async () => {
  const nobody = { token: '' };
  const attempts = [
    call('get', '/wallets', nobody),
    call('get', `/categories?walletId=${an.wallet.id}`, nobody),
    call('post', '/categories', nobody, {}),
    call('put', `/categories/${category.id}`, nobody, {}),
    call('delete', `/categories/${category.id}`, nobody),
  ];
  for (const res of await Promise.all(attempts)) assert.equal(res.status, 401);
  assert.ok(await find(category.id));
});

test('mã danh mục sai dạng trả lỗi 400', async () => {
  assert.equal((await call('delete', '/categories/abc', an)).status, 400);
  assert.equal((await call('get', '/categories', an)).status, 400);
});

test('ví đôi: cả hai người đều sửa được, chỉ có khoản chi', async () => {
  const members = [an.user._id, binh.user._id];
  const wallet = await Wallet.create({ type: 'couple', members });
  const body = { walletId: wallet.id, name: 'Hẹn hò', icon: 'heart' };

  const created = await call('post', '/categories', an, { ...body, type: 'expense' });
  assert.equal(created.status, 201);
  const path = `/categories/${created.body.id}`;
  const updated = await call('put', path, binh, { name: 'Đi chơi', icon: 'heart', hidden: false });
  assert.equal(updated.status, 200);
  assert.equal((await call('post', '/categories', an, { ...body, type: 'income' })).status, 400);
});
