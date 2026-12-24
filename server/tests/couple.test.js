import assert from 'node:assert/strict';
import { before, beforeEach, test } from 'node:test';
import { readSheet } from 'read-excel-file/node';
import request from 'supertest';
import { app } from '../app.js';
import Budget from '../models/Budget.js';
import Category from '../models/Category.js';
import Settlement from '../models/Settlement.js';
import Transaction from '../models/Transaction.js';
import Wallet from '../models/Wallet.js';
import { useDatabase } from './database.js';

const data = useDatabase();

const call = (method, path, { token }, body) =>
  request(app)[method](`/api${path}`).set('Cookie', `token=${token}`).send(body);

// Mỗi test có một cặp mới là an và binh. nga là người ngoài
let an;
let binh;
let nga;
let count = 0;
before(async () => {
  nga = await data.createUser('nga');
});
beforeEach(async () => {
  count += 1;
  an = await data.createUser(`an-${count}`);
  binh = await data.createUser(`binh-${count}`);
});

// Kết nối thẳng trong database, vì API nhập mã giới hạn số lần sai
async function connect() {
  const { body } = await call('post', '/wallets', an);
  await Wallet.updateOne({ _id: body.id }, { $push: { members: binh.user._id }, $unset: { inviteCode: '' } });
  return Wallet.findById(body.id);
}
const findCategory = (wallet, name) => Category.findOne({ walletId: wallet._id, name });
const getCouple = async (user) => (await call('get', '/wallets', user)).body.find((item) => item.type === 'couple');
const getDebt = async (wallet, user) => (await call('get', `/settlements?walletId=${wallet.id}`, user)).body;
const send = (wallet, user, amount, date = '2026-06-10') =>
  call('post', '/settlements', user, { walletId: wallet.id, amount, date });
async function pay(wallet, user, amount, date = '2026-06-01', name = 'Ăn uống') {
  const category = await findCategory(wallet, name);
  const res = await call('post', '/transactions', user, { categoryId: category.id, amount, date });
  assert.equal(res.status, 201);
  return res.body;
}

test('tạo ví, người kia nhập mã thì hai người chung một ví, mã hết dùng được', async () => {
  const created = await call('post', '/wallets', an);
  assert.equal(created.status, 201);
  assert.match(created.body.inviteCode, /^[A-HJKMNP-Z2-9]{6}$/);
  assert.equal(created.body.partner, null);
  const code = created.body.inviteCode;

  // Gõ chữ thường và thừa dấu cách vẫn nhận
  const joined = await call('post', '/wallets/join', binh, { code: ` ${code.toLowerCase()} ` });
  assert.equal(joined.status, 200);
  assert.deepEqual(await getCouple(an), {
    id: created.body.id,
    type: 'couple',
    partner: { name: binh.user.name, hasLeft: false },
  });
  assert.equal((await getCouple(binh)).partner.name, an.user.name);

  const again = await call('post', '/wallets/join', nga, { code });
  assert.equal(again.status, 404);
  assert.deepEqual(again.body, { message: 'Mã không đúng hoặc đã được dùng' });
});

test('ví đôi mới có 7 danh mục chi, không có danh mục thu, không thêm được', async () => {
  const wallet = await connect();
  const { body } = await call('get', `/categories?walletId=${wallet.id}`, binh);
  assert.equal(body.length, 7);
  assert.ok(body.every((item) => item.type === 'expense'));
  const res = await call('post', '/categories', an, { walletId: wallet.id, name: 'Lương', icon: 'money', type: 'income' });
  assert.equal(res.status, 400);
});

test('mỗi người một ví đôi: đang có thì không tạo, không vào ví khác', async () => {
  await connect();
  assert.equal((await call('post', '/wallets', an)).status, 409);
  assert.equal((await call('post', '/wallets', binh)).status, 409);
  const other = await call('post', '/wallets', nga);
  assert.equal((await call('post', '/wallets/join', an, { code: other.body.inviteCode })).status, 409);
  await call('post', `/wallets/${other.body.id}/leave`, nga);
});

test('hai người cùng nhập một mã: chỉ một người vào được', async () => {
  const { body } = await call('post', '/wallets', an);
  const em = await data.createUser(`em-${count}`);
  const results = await Promise.all(
    [binh, em].map((user) => call('post', '/wallets/join', user, { code: body.inviteCode })),
  );
  assert.deepEqual(results.map((res) => res.status).sort(), [200, 404]);
  assert.equal((await Wallet.findById(body.id)).members.length, 2);
});

test('bấm tạo ví hai lần cùng lúc: chỉ có một ví', async () => {
  const results = await Promise.all([call('post', '/wallets', an), call('post', '/wallets', an)]);
  assert.deepEqual(results.map((res) => res.status).sort(), [201, 409]);
  assert.equal(await Wallet.countDocuments({ members: an.user._id, type: 'couple' }), 1);
});

test('chưa đủ hai người thì chưa ghi được; hủy lời mời thì xóa sạch ví', async () => {
  const { body } = await call('post', '/wallets', an);
  const category = await Category.findOne({ walletId: body.id });
  const res = await call('post', '/transactions', an, { categoryId: category.id, amount: 1000, date: '2026-06-01' });
  assert.equal(res.status, 403);

  assert.equal((await call('post', `/wallets/${body.id}/leave`, an)).status, 204);
  assert.equal(await getCouple(an), undefined);
  assert.equal(await Category.countDocuments({ walletId: body.id }), 0);
  assert.equal((await call('post', '/wallets/join', binh, { code: body.inviteCode })).status, 404);
});

test('chia đôi: hai người thấy cùng một số, ngược dấu; gửi đủ thì hết nợ', async () => {
  const wallet = await connect();
  await pay(wallet, an, 600_000);
  await pay(wallet, binh, 200_000);

  const ofAn = await getDebt(wallet, an);
  assert.deepEqual([ofAn.balance, ofAn.paid, ofAn.sent], [200_000, { mine: 600_000, partner: 200_000 }, { mine: 0, partner: 0 }]);
  assert.equal((await getDebt(wallet, binh)).balance, -200_000);

  assert.equal((await send(wallet, binh, 150_000)).status, 201);
  assert.equal((await getDebt(wallet, an)).balance, 50_000);
  assert.equal((await send(wallet, binh, 50_000)).status, 201);
  const done = await getDebt(wallet, binh);
  assert.equal(done.balance, 0);
  assert.deepEqual(done.items.map((item) => [item.amount, item.isMine]), [[50_000, true], [150_000, true]]);
});

test('số lẻ: bỏ phần lẻ, hai bên vẫn khớp nhau', async () => {
  const wallet = await connect();
  await pay(wallet, an, 300_001);
  assert.equal((await getDebt(wallet, an)).balance, 150_000);
  assert.equal((await getDebt(wallet, binh)).balance, -150_000);
  await send(wallet, binh, 150_000);
  assert.equal((await getDebt(wallet, binh)).balance, 0);

  // Chỉ lệch 1đ thì coi như không ai nợ ai
  await pay(wallet, an, 1);
  await pay(wallet, an, 1);
  await pay(wallet, binh, 2);
  assert.equal((await getDebt(wallet, an)).balance, 0);
  assert.equal((await getDebt(wallet, binh)).balance, 0);
});

test('không ghi nhận quá số đang nợ, người không nợ thì không ghi được', async () => {
  const wallet = await connect();
  await pay(wallet, an, 100_000);
  const tooMuch = await send(wallet, binh, 50_001);
  assert.equal(tooMuch.status, 409);
  assert.deepEqual(tooMuch.body, { message: 'Bạn chỉ cần gửi 50.000đ' });
  const wrongSide = await send(wallet, an, 1000);
  assert.deepEqual([wrongSide.status, wrongSide.body.message], [409, 'Bạn không cần gửi tiền']);
  assert.equal(await Settlement.countDocuments({ walletId: wallet._id }), 0);
});

test('ghi nhận gửi tiền hai lần cùng lúc: không bao giờ vượt số nợ', async () => {
  const wallet = await connect();
  await pay(wallet, an, 100_000);
  const results = await Promise.all([send(wallet, binh, 50_000), send(wallet, binh, 50_000)]);
  const saved = results.filter((res) => res.status === 201).length;
  assert.ok(saved <= 1);
  assert.equal(await Settlement.countDocuments({ walletId: wallet._id }), saved);
  assert.equal((await getDebt(wallet, binh)).balance, -50_000 + saved * 50_000);
});

test('số tiền, ngày gửi sai thì báo lỗi 400', async () => {
  const wallet = await connect();
  await pay(wallet, an, 100_000);
  for (const [amount, date] of [[0, '2026-06-10'], [1.5, '2026-06-10'], ['1000', '2026-06-10'], [1000, '9999-01-01'], [1000, '2026-02-30']]) {
    assert.equal((await send(wallet, binh, amount, date)).status, 400, `${amount} ${date}`);
  }
});

test('chỉ người ghi mới sửa, xóa khoản chi và lần gửi tiền', async () => {
  const wallet = await connect();
  const item = await pay(wallet, an, 100_000);
  const category = await findCategory(wallet, 'Đi lại');
  const changes = { categoryId: category.id, amount: 1, date: '2026-06-01' };
  assert.equal((await call('put', `/transactions/${item.id}`, binh, changes)).status, 403);
  assert.equal((await call('delete', `/transactions/${item.id}`, binh)).status, 403);

  const { body: sent } = await send(wallet, binh, 20_000);
  assert.equal((await call('delete', `/settlements/${sent.id}`, an)).status, 403);
  assert.equal((await call('delete', `/settlements/${sent.id}`, nga)).status, 404);
  assert.equal((await call('delete', `/settlements/${sent.id}`, binh)).status, 204);
  assert.equal((await getDebt(wallet, binh)).balance, -50_000);
});

test('người ngoài không xem, không ghi được gì trong ví đôi', async () => {
  const wallet = await connect();
  const category = await findCategory(wallet, 'Ăn uống');
  const id = wallet.id;
  const results = await Promise.all([
    call('get', `/settlements?walletId=${id}`, nga),
    call('get', `/transactions?walletId=${id}&month=2026-06`, nga),
    call('get', `/transactions/export?walletId=${id}&month=2026-06`, nga),
    call('get', `/stats?walletId=${id}&today=2026-06-15`, nga),
    call('post', '/settlements', nga, { walletId: id, amount: 1000, date: '2026-06-01' }),
    call('post', '/transactions', nga, { categoryId: category.id, amount: 1000, date: '2026-06-01' }),
    call('post', `/wallets/${id}/leave`, nga),
  ]);
  assert.deepEqual(results.map((res) => res.status), results.map(() => 404));
  assert.equal((await request(app).get(`/api/settlements?walletId=${id}`)).status, 401);
  // Hai người vẫn không thấy ví cá nhân của nhau
  assert.equal((await call('get', `/stats?walletId=${an.wallet.id}&today=2026-06-15`, binh)).status, 404);
});

test('ví cá nhân không có phần chia tiền và không rời được', async () => {
  assert.equal((await call('get', `/settlements?walletId=${an.wallet.id}`, an)).status, 404);
  assert.equal((await send(an.wallet, an, 1000)).status, 404);
  assert.equal((await call('post', `/wallets/${an.wallet.id}/leave`, an)).status, 400);
});

test('danh sách giao dịch: tổng theo người trả, lọc theo người trả', async () => {
  const wallet = await connect();
  await pay(wallet, an, 300_000, '2026-06-01');
  await pay(wallet, binh, 100_000, '2026-06-02');
  await pay(wallet, binh, 900_000, '2026-05-31');
  const list = async (user, query = '') =>
    (await call('get', `/transactions?walletId=${wallet.id}&month=2026-06${query}`, user)).body;

  const all = await list(an);
  assert.deepEqual([all.mine, all.partner, all.count], [300_000, 100_000, 2]);
  assert.deepEqual(all.items.map((item) => [item.amount, item.isMine]), [[100_000, false], [300_000, true]]);
  assert.deepEqual([(await list(binh)).mine, (await list(binh)).partner], [100_000, 300_000]);

  const mine = await list(an, '&payer=mine');
  assert.deepEqual([mine.count, mine.dayTotals, mine.mine], [1, { '2026-06-01': -300_000 }, 300_000]);
  const partner = await list(an, '&payer=partner');
  assert.deepEqual([partner.count, partner.items[0].amount], [1, 100_000]);
  assert.equal((await call('get', `/transactions?walletId=${wallet.id}&month=2026-06&payer=ai`, an)).status, 400);
});

test('thống kê: mỗi người đã trả bao nhiêu trong từng tháng', async () => {
  const wallet = await connect();
  await pay(wallet, an, 300_000, '2026-05-10', 'Nhà ở');
  await pay(wallet, binh, 100_000, '2026-05-20');
  await pay(wallet, binh, 50_000, '2026-06-01');
  const { body } = await call('get', `/stats?walletId=${wallet.id}&today=2026-06-15`, an);
  assert.equal(body.balance, undefined);
  const [may, june] = body.months.slice(-2);
  assert.deepEqual([may.expense, may.mine, may.partner], [400_000, 300_000, 100_000]);
  assert.deepEqual(may.categories.map((item) => item.name), ['Nhà ở', 'Ăn uống']);
  assert.deepEqual([june.mine, june.partner, june.previous.expense], [0, 50_000, 300_000]);
});

test('file Excel của ví đôi có tên người trả và tổng của từng người', async () => {
  const wallet = await connect();
  await pay(wallet, an, 300_000, '2026-06-01');
  await pay(wallet, binh, 100_000, '2026-06-02');
  const res = await call('get', `/transactions/export?walletId=${wallet.id}&month=2026-06`, an).buffer().parse((stream, done) => {
    const chunks = [];
    stream.on('data', (chunk) => chunks.push(chunk));
    stream.on('end', () => done(null, Buffer.concat(chunks)));
  });
  assert.equal(res.status, 200);
  const rows = (await readSheet(res.body)).map((row) => row.filter((cell) => cell !== null));
  assert.deepEqual(rows.find((row) => row[0] === 'Ngày'), ['Ngày', 'Danh mục', 'Ghi chú', 'Người trả', 'Số tiền']);
  assert.ok(rows.some((row) => row.includes(an.user.name) && row.includes(300_000)));
  assert.deepEqual(rows.slice(-3), [
    ['Tổng cộng', 400_000],
    [`${an.user.name} đã trả`, 300_000],
    [`${binh.user.name} đã trả`, 100_000],
  ]);
});

test('xem trước Excel của ví đôi: "của tôi" theo người đang xem, người ngoài không xem được', async () => {
  const wallet = await connect();
  await pay(wallet, an, 300_000, '2026-06-01');
  await pay(wallet, binh, 100_000, '2026-06-02');
  const preview = (user) =>
    call('get', `/transactions/export/preview?walletId=${wallet.id}&month=2026-06`, user);

  const { body } = await preview(binh);
  assert.equal(body.title, 'Chi chung tháng 06/2026');
  assert.deepEqual(body.headers, ['Ngày', 'Danh mục', 'Ghi chú', 'Người trả', 'Số tiền']);
  assert.deepEqual(body.rows.map((row) => row.slice(3)), [[an.user.name, 300_000], [binh.user.name, 100_000]]);
  assert.deepEqual(body.totals, [
    ['Tổng cộng', '', 400_000],
    [`${binh.user.name} đã trả`, '', 100_000],
    [`${an.user.name} đã trả`, '', 300_000],
  ]);
  assert.equal((await preview(nga)).status, 404);
});

test('một người rời: người ở lại chỉ xem, người rời không xem được nữa', async () => {
  const wallet = await connect();
  const item = await pay(wallet, an, 100_000);
  assert.equal((await call('post', `/wallets/${wallet.id}/leave`, binh)).status, 204);

  assert.equal(await getCouple(binh), undefined);
  assert.equal((await call('get', `/settlements?walletId=${wallet.id}`, binh)).status, 404);
  assert.deepEqual((await getCouple(an)).partner, { name: binh.user.name, hasLeft: true });
  assert.equal((await getDebt(wallet, an)).balance, 50_000);

  const category = await findCategory(wallet, 'Ăn uống');
  const body = { categoryId: category.id, amount: 1000, date: '2026-06-01' };
  const writes = await Promise.all([
    call('post', '/transactions', an, body),
    call('put', `/transactions/${item.id}`, an, body),
    call('delete', `/transactions/${item.id}`, an),
    call('post', '/categories', an, { walletId: wallet.id, name: 'Mèo', icon: 'other', type: 'expense' }),
    call('put', `/categories/${category.id}`, an, { name: 'Mèo', icon: 'other', hidden: false }),
    call('delete', `/categories/${category.id}`, an),
    call('put', '/budgets', an, { categoryId: category.id, month: '2026-06', limit: 1000 }),
    call('delete', `/budgets/${category.id}?month=2026-06`, an),
    send(wallet, an, 1000),
  ]);
  for (const res of writes) {
    assert.deepEqual([res.status, res.body.message], [403, 'Ví đôi cần đủ hai người mới ghi được']);
  }
  // Người đã rời tạo được ví mới với người khác
  assert.equal((await call('post', '/wallets', binh)).status, 201);
});

test('người cuối cùng rời: xóa sạch dữ liệu của ví, ví cá nhân còn nguyên', async () => {
  const wallet = await connect();
  await pay(wallet, an, 100_000);
  await send(wallet, binh, 10_000);
  const category = await findCategory(wallet, 'Ăn uống');
  await call('put', '/budgets', an, { categoryId: category.id, month: '2026-06', limit: 1000 });
  await call('post', `/wallets/${wallet.id}/leave`, an);
  assert.equal((await call('post', `/wallets/${wallet.id}/leave`, binh)).status, 204);

  assert.equal(await Wallet.exists({ _id: wallet._id }), null);
  for (const model of [Transaction, Settlement, Budget, Category]) {
    assert.equal(await model.countDocuments({ walletId: wallet._id }), 0, model.modelName);
  }
  assert.equal(await Category.countDocuments({ walletId: an.wallet._id }), 10);
});

test('hai người cùng rời một lúc: không còn ví nào sót lại', async () => {
  const wallet = await connect();
  await pay(wallet, an, 100_000);
  const results = await Promise.all([an, binh].map((user) => call('post', `/wallets/${wallet.id}/leave`, user)));
  assert.ok(results.every((res) => res.status === 204));
  assert.equal(await Wallet.exists({ _id: wallet._id }), null);
  assert.equal(await Transaction.countDocuments({ walletId: wallet._id }), 0);
});

// Để cuối cùng vì sau test này mọi lần nhập mã đều bị chặn
test('nhập sai mã quá nhiều lần thì bị chặn, nhập thiếu ký tự thì báo lỗi', async () => {
  assert.equal((await call('post', '/wallets/join', nga, { code: 'ABC' })).status, 400);
  assert.equal((await call('post', '/wallets/join', nga, {})).status, 400);
  const statuses = [];
  for (let i = 0; i < 10; i++) {
    statuses.push((await call('post', '/wallets/join', nga, { code: 'AAAAAA' })).status);
  }
  assert.equal(statuses.at(-1), 429);
});
