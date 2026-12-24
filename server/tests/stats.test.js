import assert from 'node:assert/strict';
import { before, beforeEach, test } from 'node:test';
import request from 'supertest';
import { app } from '../app.js';
import Category from '../models/Category.js';
import Transaction from '../models/Transaction.js';
import Wallet from '../models/Wallet.js';
import { latestDate, listMonths, nextMonth, previousMonth } from '../utils/fields.js';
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

const record = (category, date, amount) =>
  Transaction.create({
    walletId: an.wallet._id,
    userId: an.user._id,
    categoryId: category._id,
    type: category.type,
    amount,
    date,
  });
const getStats = (today, user = an) => call('get', `/stats?walletId=${an.wallet.id}&today=${today}`, user);
const setOpening = (openingBalance, user = an) =>
  call('put', `/wallets/${an.wallet.id}`, user, { openingBalance });

test('ví mới: số dư 0đ, đủ 6 tháng trống, sang cả năm trước', async () => {
  const { status, body } = await getStats('2026-02-10');
  assert.equal(status, 200);
  assert.equal(body.balance, 0);
  assert.equal(body.openingBalance, 0);
  assert.deepEqual(
    body.months.map((item) => item.month),
    ['2025-09', '2025-10', '2025-11', '2025-12', '2026-01', '2026-02'],
  );
  for (const item of body.months) {
    assert.deepEqual([item.income, item.expense, item.categories], [0, 0, []]);
    assert.deepEqual(item.previous, { income: 0, expense: 0 });
  }
});

test('số dư = số tiền ban đầu + mọi khoản thu - mọi khoản chi, kể cả khoản cũ hơn 6 tháng', async () => {
  assert.equal((await setOpening(2_000_000)).status, 204);
  await record(salary, '2020-01-01', 5_000_000);
  await record(food, '2026-05-31', 1_500_000);
  assert.equal((await getStats('2026-06-15')).body.balance, 5_500_000);

  // Đổi số tiền ban đầu về 0 thì số dư giảm theo
  assert.equal((await setOpening(0)).status, 204);
  const { body } = await getStats('2026-06-15');
  assert.deepEqual([body.openingBalance, body.balance], [0, 3_500_000]);
});

test('số dư đổi theo khi sửa, xóa khoản cũ, và âm được', async () => {
  const old = await record(food, '2025-01-01', 300_000);
  assert.equal((await getStats('2026-06-15')).body.balance, -300_000);
  const body = { categoryId: food.id, amount: 100_000, date: '2025-01-01' };
  assert.equal((await call('put', `/transactions/${old.id}`, an, body)).status, 200);
  assert.equal((await getStats('2026-06-15')).body.balance, -100_000);
  assert.equal((await call('delete', `/transactions/${old.id}`, an)).status, 204);
  assert.equal((await getStats('2026-06-15')).body.balance, 0);
});

test('mỗi tháng: tổng đúng cả ngày đầu, ngày cuối; danh mục xếp từ nhiều tới ít', async () => {
  await record(salary, '2026-05-01', 10_000_000);
  await record(food, '2026-05-31', 200_000);
  await record(food, '2026-05-10', 100_000);
  await record(fun, '2026-05-10', 700_000);
  await record(food, '2026-06-01', 50_000);
  // Danh mục đã ẩn vẫn phải có trong báo cáo cũ
  await Category.updateOne({ _id: fun._id }, { hidden: true });

  const { body } = await getStats('2026-06-15');
  const may = body.months.find((item) => item.month === '2026-05');
  assert.deepEqual([may.income, may.expense], [10_000_000, 1_000_000]);
  assert.deepEqual(may.categories, [
    { id: fun.id, name: 'Giải trí', icon: 'play', total: 700_000 },
    { id: food.id, name: 'Ăn uống', icon: 'coffee', total: 300_000 },
  ]);
  assert.equal(body.months.at(-1).expense, 50_000);
});

test('tháng này so với cùng số ngày của tháng trước, tháng cũ so với cả tháng trước', async () => {
  await record(food, '2026-04-30', 40_000);
  await record(food, '2026-05-15', 100_000);
  await record(food, '2026-05-16', 900_000);
  await record(salary, '2026-05-15', 5_000_000);

  const { body } = await getStats('2026-06-15');
  assert.deepEqual(body.months.at(-1).previous, { income: 5_000_000, expense: 100_000 });
  assert.deepEqual(body.months.at(-2).previous, { income: 0, expense: 40_000 });

  // Ngày 31/3: tháng 2 ngắn hơn thì so với cả tháng 2
  await record(food, '2026-02-28', 70_000);
  assert.deepEqual((await getStats('2026-03-31')).body.months.at(-1).previous.expense, 70_000);
});

test('tháng đầu tiên trong 6 tháng cũng có tháng trước để so', async () => {
  await record(food, '2025-12-20', 80_000);
  const { body } = await getStats('2026-06-15');
  assert.equal(body.months[0].month, '2026-01');
  assert.deepEqual(body.months[0].previous, { income: 0, expense: 80_000 });
});

test('người ngoài không xem, không sửa được; chưa đăng nhập thì 401', async () => {
  assert.equal((await getStats('2026-06-15', binh)).status, 404);
  assert.equal((await setOpening(1000, binh)).status, 404);
  assert.equal((await getStats('2026-06-15')).body.openingBalance, 0);
  assert.equal((await request(app).get('/api/stats')).status, 401);
  assert.equal((await request(app).put(`/api/wallets/${an.wallet.id}`)).status, 401);
});

test('số tiền ban đầu sai thì báo lỗi, giữ số cũ', async () => {
  await setOpening(500_000);
  for (const value of [-1, 1.5, '1000', null, undefined, 1_000_000_000_000]) {
    const res = await setOpening(value);
    assert.equal(res.status, 400, String(value));
    assert.ok(res.body.message);
  }
  assert.equal((await setOpening(999_999_999_999)).status, 204);
  assert.equal((await getStats('2026-06-15')).body.balance, 999_999_999_999);
  const wrongId = await call('put', '/wallets/sai', an, { openingBalance: 1 });
  assert.equal(wrongId.status, 400);
});

test('ví đôi không có số tiền ban đầu', async () => {
  const couple = await Wallet.create({ type: 'couple', members: [an.user._id] });
  const res = await call('put', `/wallets/${couple.id}`, an, { openingBalance: 1000 });
  assert.equal(res.status, 400);
  assert.deepEqual(res.body, { message: 'Chỉ ví cá nhân có số tiền ban đầu' });
});

test('ngày hoặc mã ví sai thì báo lỗi 400', async () => {
  const wallet = an.wallet.id;
  for (const query of [
    '',
    `walletId=${wallet}`,
    `walletId=sai&today=2026-06-15`,
    `walletId=${wallet}&today=2026-02-30`,
    `walletId=${wallet}&today=2026-6-1`,
    `walletId=${wallet}&today=1999-12-31`,
    `walletId=${wallet}&today=9999-01-01`,
  ]) {
    assert.equal((await call('get', `/stats?${query}`, an)).status, 400, query);
  }
  assert.equal((await getStats(latestDate())).status, 200);
});

test('tính tháng trước, tháng sau qua năm mới', () => {
  assert.equal(previousMonth('2027-01'), '2026-12');
  assert.equal(previousMonth('2026-10'), '2026-09');
  assert.equal(nextMonth(previousMonth('2026-03')), '2026-03');
  assert.deepEqual(listMonths('2026-11', '2027-02'), ['2026-11', '2026-12', '2027-01', '2027-02']);
  assert.deepEqual(listMonths('2026-05', '2026-05'), ['2026-05']);
});
