import assert from 'node:assert/strict';
import { before, beforeEach, test } from 'node:test';
import request from 'supertest';
import { app } from '../app.js';
import { latestDate, nextMonth } from '../utils/fields.js';
import Budget from '../models/Budget.js';
import Category from '../models/Category.js';
import Transaction from '../models/Transaction.js';
import Wallet from '../models/Wallet.js';
import { useDatabase } from './database.js';

const data = useDatabase();

const call = (method, path, { token }, body) =>
  request(app)[method](`/api${path}`).set('Cookie', `token=${token}`).send(body);

// Mỗi test có một người dùng mới tên an. binh là người ngoài
let an;
let binh;
let food;
let fun;
let salary;
let count = 0;
before(async () => {
  binh = await data.createUser('binh');
});
beforeEach(async () => {
  count += 1;
  an = await data.createUser(`an-${count}`);
  const find = (name) => Category.findOne({ walletId: an.wallet._id, name });
  [food, fun, salary] = await Promise.all(['Ăn uống', 'Giải trí', 'Lương'].map(find));
});

const setLimit = (category, month, limit, user = an) =>
  call('put', '/budgets', user, { categoryId: category.id, month, limit });
const removeLimit = (category, month, user = an) =>
  call('delete', `/budgets/${category.id}?month=${month}`, user);
const list = (month, user = an) => call('get', `/budgets?walletId=${an.wallet.id}&month=${month}`, user);
// [hạn mức, chuyển từ tháng trước, được tiêu, đã chi]
async function read(category, month) {
  const { body } = await list(month);
  const { limit, carried, available, spent } = body.find((item) => item.categoryId === category.id);
  return [limit, carried, available, spent];
}
const spend = (category, date, amount) =>
  Transaction.create({
    walletId: an.wallet._id,
    userId: an.user._id,
    categoryId: category._id,
    type: category.type,
    amount,
    date,
  });

test('chưa đặt gì: đủ 7 danh mục chi, không có danh mục thu', async () => {
  const { status, body } = await list('2026-01');
  assert.equal(status, 200);
  assert.equal(body.length, 7);
  assert.deepEqual(body[0], { categoryId: food.id, limit: null, carried: 0, available: 0, spent: 0 });
  assert.ok(!body.some((item) => item.categoryId === salary.id));
});

test('tháng dư thì cộng vào tháng sau, qua cả năm mới', async () => {
  assert.equal((await setLimit(food, '2025-12', 2_000_000)).status, 204);
  await spend(food, '2025-12-01', 1_000_000);
  await spend(food, '2025-12-31', 640_000);
  await spend(food, '2026-01-01', 1_900_000);
  assert.deepEqual(await read(food, '2025-12'), [2_000_000, 0, 2_000_000, 1_640_000]);
  assert.deepEqual(await read(food, '2026-01'), [2_000_000, 360_000, 2_360_000, 1_900_000]);
  assert.deepEqual(await read(food, '2026-02'), [2_000_000, 460_000, 2_460_000, 0]);
});

test('tháng vượt thì trừ vào tháng sau, vượt nhiều thì âm rồi bù dần', async () => {
  await setLimit(fun, '2026-01', 600_000);
  await spend(fun, '2026-01-10', 690_000);
  assert.deepEqual(await read(fun, '2026-02'), [600_000, -90_000, 510_000, 0]);
  await spend(fun, '2026-02-10', 1_410_000);
  assert.deepEqual(await read(fun, '2026-03'), [600_000, -900_000, -300_000, 0]);
  assert.deepEqual(await read(fun, '2026-04'), [600_000, -300_000, 300_000, 0]);
  assert.deepEqual(await read(fun, '2026-05'), [600_000, 300_000, 900_000, 0]);
});

test('khoản chi trước khi đặt hạn mức không bị tính vào phần chuyển', async () => {
  await spend(food, '2026-01-10', 5_000_000);
  await setLimit(food, '2026-02', 1_000_000);
  assert.deepEqual(await read(food, '2026-01'), [null, 0, 0, 5_000_000]);
  assert.deepEqual(await read(food, '2026-02'), [1_000_000, 0, 1_000_000, 0]);
});

test('các danh mục không lẫn phần dư của nhau, khoản thu không tính', async () => {
  await setLimit(food, '2026-01', 1_000_000);
  await setLimit(fun, '2026-02', 500_000);
  await spend(food, '2026-01-05', 100_000);
  await spend(fun, '2026-01-05', 300_000);
  await spend(salary, '2026-01-05', 9_000_000);
  assert.deepEqual(await read(food, '2026-02'), [1_000_000, 900_000, 1_900_000, 0]);
  assert.deepEqual(await read(fun, '2026-02'), [500_000, 0, 500_000, 0]);
});

test('đổi hạn mức: tháng trước giữ nguyên, tháng sau theo mức mới', async () => {
  await setLimit(food, '2026-01', 1_000_000);
  await setLimit(food, '2026-03', 3_000_000);
  assert.deepEqual(await read(food, '2026-02'), [1_000_000, 1_000_000, 2_000_000, 0]);
  assert.deepEqual(await read(food, '2026-03'), [3_000_000, 2_000_000, 5_000_000, 0]);
  await setLimit(food, '2026-03', 2_000_000);
  assert.deepEqual(await read(food, '2026-04'), [2_000_000, 4_000_000, 6_000_000, 0]);
});

test('sửa hay xóa khoản chi cũ thì phần chuyển đổi theo', async () => {
  await setLimit(food, '2026-01', 1_000_000);
  const old = await spend(food, '2026-01-10', 400_000);
  assert.deepEqual(await read(food, '2026-02'), [1_000_000, 600_000, 1_600_000, 0]);
  await call('delete', `/transactions/${old.id}`, an);
  assert.deepEqual(await read(food, '2026-02'), [1_000_000, 1_000_000, 2_000_000, 0]);
});

test('bỏ hạn mức: tháng trước giữ nguyên, đặt lại thì bắt đầu từ 0', async () => {
  await setLimit(food, '2026-01', 1_000_000);
  await setLimit(food, '2026-05', 9_000_000);
  assert.equal((await removeLimit(food, '2026-03')).status, 204);
  assert.deepEqual(await read(food, '2026-02'), [1_000_000, 1_000_000, 2_000_000, 0]);
  for (const month of ['2026-03', '2026-05']) assert.deepEqual(await read(food, month), [null, 0, 0, 0]);
  await setLimit(food, '2026-06', 500_000);
  assert.deepEqual(await read(food, '2026-06'), [500_000, 0, 500_000, 0]);
  // Bỏ khi không có hạn mức thì không sao
  assert.equal((await removeLimit(fun, '2026-03')).status, 204);
});

test('đặt cùng lúc nhiều lần chỉ tạo một ngân sách', async () => {
  const results = await Promise.all([1, 2, 3, 4].map((n) => setLimit(food, '2026-01', n * 1000)));
  assert.deepEqual(results.map((res) => res.status), [204, 204, 204, 204]);
  assert.equal(await Budget.countDocuments({ categoryId: food._id }), 1);
});

test('đặt được cho tháng sau, không xa hơn', async () => {
  const next = nextMonth(latestDate().slice(0, 7));
  assert.equal((await setLimit(food, next, 1000)).status, 204);
  const tooFar = await setLimit(food, nextMonth(next), 1000);
  assert.equal(tooFar.status, 400);
  assert.deepEqual(tooFar.body, { message: 'Chỉ đặt trước được cho tháng sau' });
  assert.equal((await list(nextMonth(next))).status, 400);
});

test('nextMonth qua năm mới', () => {
  assert.equal(nextMonth('2026-01'), '2026-02');
  assert.equal(nextMonth('2026-09'), '2026-10');
  assert.equal(nextMonth('2026-12'), '2027-01');
});

for (const [reason, change] of [
  ['hạn mức 0', { limit: 0 }],
  ['hạn mức âm', { limit: -1 }],
  ['hạn mức lẻ', { limit: 1.5 }],
  ['hạn mức là chữ', { limit: '1000' }],
  ['hạn mức quá lớn', { limit: 1_000_000_000_000 }],
  ['tháng 13', { month: '2026-13' }],
  ['tháng quá xa trong quá khứ', { month: '0001-01' }],
  ['thiếu tháng', { month: undefined }],
  ['mã danh mục sai dạng', { categoryId: 'abc' }],
]) {
  test(`từ chối ${reason}`, async () => {
    const body = { categoryId: food.id, month: '2026-01', limit: 1000, ...change };
    assert.equal((await call('put', '/budgets', an, body)).status, 400);
    assert.equal(await Budget.countDocuments({ walletId: an.wallet._id }), 0);
  });
}

test('không đặt cho danh mục thu hay danh mục đang ẩn, nhưng bỏ được hạn mức của mục ẩn', async () => {
  assert.equal((await setLimit(salary, '2026-01', 1000)).status, 400);
  await setLimit(food, '2026-01', 1000);
  await Category.updateOne({ _id: food._id }, { hidden: true });
  assert.equal((await setLimit(food, '2026-01', 2000)).status, 400);
  assert.deepEqual(await read(food, '2026-01'), [1000, 0, 1000, 0]);
  assert.equal((await removeLimit(food, '2026-01')).status, 204);
  assert.deepEqual(await read(food, '2026-01'), [null, 0, 0, 0]);
});

test('xóa danh mục thì xóa luôn ngân sách của nó', async () => {
  await setLimit(food, '2026-01', 1000);
  await setLimit(fun, '2026-01', 1000);
  assert.equal((await call('delete', `/categories/${food.id}`, an)).status, 204);
  assert.equal(await Budget.countDocuments({ categoryId: food._id }), 0);
  assert.equal(await Budget.countDocuments({ categoryId: fun._id }), 1);
});

test('người ngoài không xem, đặt, bỏ được', async () => {
  await setLimit(food, '2026-01', 1000);
  assert.equal((await list('2026-01', binh)).status, 404);
  assert.equal((await setLimit(food, '2026-01', 5, binh)).status, 404);
  assert.equal((await removeLimit(food, '2026-01', binh)).status, 404);
  assert.deepEqual(await read(food, '2026-01'), [1000, 0, 1000, 0]);
});

test('chưa đăng nhập thì mọi API đều từ chối', async () => {
  for (const [method, path] of [['get', '/'], ['put', '/'], ['delete', `/${food.id}`]]) {
    assert.equal((await request(app)[method](`/api/budgets${path}`)).status, 401);
  }
});

test('ví đôi: cả hai cùng đặt được, tính khoản chi của cả hai', async () => {
  const wallet = await Wallet.create({ type: 'couple', members: [an.user._id, binh.user._id] });
  const shared = await Category.create({ walletId: wallet._id, name: 'Chung', type: 'expense', icon: 'home' });
  assert.equal((await setLimit(shared, '2026-01', 1000, binh)).status, 204);
  for (const { user } of [an, binh]) {
    await Transaction.create({
      walletId: wallet._id,
      userId: user._id,
      categoryId: shared._id,
      type: 'expense',
      amount: 300,
      date: '2026-01-05',
    });
  }
  const { body } = await call('get', `/budgets?walletId=${wallet.id}&month=2026-02`, an);
  assert.deepEqual(body, [{ categoryId: shared.id, limit: 1000, carried: 400, available: 1400, spent: 0 }]);
});
