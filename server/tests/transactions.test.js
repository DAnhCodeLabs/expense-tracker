import assert from 'node:assert/strict';
import { before, beforeEach, test } from 'node:test';
import { readSheet } from 'read-excel-file/node';
import request from 'supertest';
import { app } from '../app.js';
import Category from '../models/Category.js';
import Transaction from '../models/Transaction.js';
import Wallet from '../models/Wallet.js';
import { useDatabase } from './database.js';

const data = useDatabase();

const call = (method, path, { token }, body) =>
  request(app)[method](`/api${path}`).set('Cookie', `token=${token}`).send(body);

// Mỗi test có một người dùng mới tên an, chưa có giao dịch nào. binh là người ngoài
let an;
let binh;
let food; // danh mục chi
let salary; // danh mục thu
let count = 0;
before(async () => {
  binh = await data.createUser('binh');
});
beforeEach(async () => {
  count += 1;
  an = await data.createUser(`an-${count}`);
  food = await Category.findOne({ walletId: an.wallet._id, name: 'Ăn uống' });
  salary = await Category.findOne({ walletId: an.wallet._id, name: 'Lương' });
});

const create = (body, user = an) =>
  call('post', '/transactions', user, {
    categoryId: food.id,
    amount: 50000,
    date: '2026-01-15',
    ...body,
  });
const list = async (query, user = an) => {
  const params = new URLSearchParams({ walletId: an.wallet.id, month: '2026-01', ...query });
  return call('get', `/transactions?${params}`, user);
};
const notes = (res) => res.body.items.map((item) => item.note);

test('ghi khoản chi và khoản thu: loại lấy theo danh mục, không theo người gửi', async () => {
  const res = await create({ note: '  Phở  ', type: 'income', walletId: binh.wallet.id, userId: binh.user.id });
  assert.equal(res.status, 201);
  const { id, ...rest } = res.body;
  assert.deepEqual(rest, {
    categoryId: food.id,
    type: 'expense',
    amount: 50000,
    date: '2026-01-15',
    note: 'Phở',
  });
  const saved = await Transaction.findById(id);
  assert.equal(String(saved.walletId), an.wallet.id);
  assert.equal(String(saved.userId), an.user.id);

  assert.equal((await create({ categoryId: salary.id })).body.type, 'income');
});

const tomorrow = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
const invalidBodies = [
  ['số tiền 0', { amount: 0 }, 'Số tiền phải lớn hơn 0'],
  ['số tiền âm', { amount: -5000 }, 'Số tiền phải lớn hơn 0'],
  ['số tiền lẻ', { amount: 1.5 }, 'Số tiền phải là số nguyên'],
  ['số tiền dạng chữ', { amount: '50000' }, 'Số tiền phải là số nguyên'],
  ['số tiền quá lớn', { amount: 1_000_000_000_000 }, 'Số tiền quá lớn'],
  ['ngày không có thật', { date: '2026-02-30' }, 'Ngày không hợp lệ'],
  ['ngày sai dạng', { date: '15/01/2026' }, 'Ngày không hợp lệ'],
  ['ngày tương lai', { date: tomorrow }, 'Không ghi cho ngày tương lai'],
  ['ghi chú quá dài', { note: 'a'.repeat(201) }, 'Ghi chú tối đa 200 ký tự'],
  ['thiếu danh mục', { categoryId: undefined }, 'Thiếu mã'],
  ['câu truy vấn thay cho danh mục', { categoryId: { $ne: null } }, 'Thiếu mã'],
];
for (const [reason, body, message] of invalidBodies) {
  test(`ghi: từ chối ${reason}`, async () => {
    const res = await create(body);
    assert.equal(res.status, 400);
    assert.deepEqual(res.body, { message });
    assert.equal(await Transaction.countDocuments({ walletId: an.wallet._id }), 0);
  });
}

test('ghi: nhận số tiền lớn nhất và ngày hôm nay', async () => {
  const today = new Date().toISOString().slice(0, 10);
  assert.equal((await create({ amount: 999_999_999_999, date: today })).status, 201);
});

test('danh mục ẩn: không ghi mới, khoản cũ vẫn sửa được, không chuyển sang được', async () => {
  const old = (await create({})).body;
  const other = (await create({ categoryId: salary.id })).body;
  await Category.updateOne({ _id: food._id }, { hidden: true });

  assert.equal((await create({})).status, 400);
  const body = { categoryId: food.id, amount: 60000, date: '2026-01-15' };
  assert.equal((await call('put', `/transactions/${old.id}`, an, body)).status, 200);
  const moved = await call('put', `/transactions/${other.id}`, an, body);
  assert.equal(moved.status, 400);
  assert.equal(moved.body.message, 'Danh mục này đang ẩn');
});

test('danh sách: đúng tháng kể cả ngày đầu và cuối, mới nhất ở trên', async () => {
  for (const date of ['2025-12-31', '2026-01-01', '2026-01-31', '2026-02-01']) {
    await create({ date, note: date });
  }
  await create({ date: '2026-01-31', note: 'ghi sau cùng ngày' });
  assert.deepEqual(notes(await list()), ['ghi sau cùng ngày', '2026-01-31', '2026-01-01']);
  assert.deepEqual(notes(await list({ month: '2026-02' })), ['2026-02-01']);
});

test('tổng tháng không đổi theo bộ lọc, tổng ngày thì có', async () => {
  await create({ amount: 50000 });
  await create({ amount: 30000, date: '2026-01-16' });
  await create({ amount: 1000000, categoryId: salary.id });

  const all = (await list()).body;
  assert.equal(all.income, 1000000);
  assert.equal(all.expense, 80000);
  assert.equal(all.count, 3);
  assert.deepEqual(all.dayTotals, { '2026-01-15': 950000, '2026-01-16': -30000 });

  const spending = (await list({ type: 'expense' })).body;
  assert.equal(spending.income, 1000000);
  assert.equal(spending.expense, 80000);
  assert.equal(spending.count, 2);
  assert.deepEqual(spending.dayTotals, { '2026-01-15': -50000, '2026-01-16': -30000 });

  assert.equal((await list({ categoryId: salary.id })).body.count, 1);
});

test('tháng không có gì trả về số 0', async () => {
  assert.deepEqual((await list()).body, {
    income: 0,
    expense: 0,
    count: 0,
    dayTotals: {},
    items: [],
  });
});

test('tìm ghi chú: không phân biệt hoa thường, ký hiệu đặc biệt là chữ thường', async () => {
  for (const note of ['Phở bò', 'Giảm 50% (Tết)', 'a.b', 'axb', '']) await create({ note });
  assert.deepEqual(notes(await list({ q: 'PHỞ' })), ['Phở bò']);
  assert.deepEqual(notes(await list({ q: 'a.b' })), ['a.b']);
  assert.deepEqual(notes(await list({ q: '50% (' })), ['Giảm 50% (Tết)']);
  assert.deepEqual(notes(await list({ q: '.*' })), []);
  // Cùng một chữ nhưng máy gõ theo kiểu dấu rời
  assert.deepEqual(notes(await list({ q: 'phở'.normalize('NFD') })), ['Phở bò']);
});

test('phân trang: 20 khoản một trang, không trùng, không sót', async () => {
  await Transaction.insertMany(
    Array.from({ length: 45 }, (_, index) => ({
      walletId: an.wallet._id,
      userId: an.user._id,
      categoryId: food._id,
      type: 'expense',
      amount: 1000,
      date: '2026-01-10',
      note: `khoản ${index}`,
    })),
  );
  const pages = await Promise.all([1, 2, 3, 4].map((page) => list({ page })));
  assert.deepEqual(pages.map((res) => res.body.items.length), [20, 20, 5, 0]);
  assert.equal(new Set(pages.flatMap(notes)).size, 45);
  assert.equal(pages[1].body.count, 45);
  assert.deepEqual(pages[1].body.dayTotals, { '2026-01-10': -45000 });
});

const invalidQueries = [
  { month: '2026-13' },
  { month: 'abc' },
  { type: 'khac' },
  { page: '0' },
  { page: 'abc' },
  { categoryId: 'abc' },
  { walletId: 'abc' },
];
for (const query of invalidQueries) {
  test(`danh sách: từ chối ${JSON.stringify(query)}`, async () => {
    assert.equal((await list(query)).status, 400);
  });
}

test('sửa: đổi được mọi thứ, chuyển chi thành thu thì loại đổi theo', async () => {
  const { id } = (await create({ note: 'cũ' })).body;
  const body = { categoryId: salary.id, amount: 70000, date: '2026-01-20', note: 'mới' };
  const res = await call('put', `/transactions/${id}`, an, body);
  assert.equal(res.status, 200);
  assert.deepEqual(res.body, { id, ...body, type: 'income' });
  const { income, expense } = (await list()).body;
  assert.deepEqual([income, expense], [70000, 0]);
});

test('sửa: không chuyển được sang danh mục của ví khác, dữ liệu sai thì giữ nguyên', async () => {
  const { id } = (await create({})).body;
  const foreign = await Category.findOne({ walletId: binh.wallet._id });
  const body = { categoryId: foreign.id, amount: 1, date: '2026-01-15' };
  assert.equal((await call('put', `/transactions/${id}`, an, body)).status, 404);
  assert.equal((await call('put', `/transactions/${id}`, an, { ...body, amount: 0 })).status, 400);
  assert.equal((await Transaction.findById(id)).amount, 50000);
});

test('xóa: mất hẳn, xóa lần nữa trả 404', async () => {
  const { id } = (await create({})).body;
  assert.equal((await call('delete', `/transactions/${id}`, an)).status, 204);
  assert.equal(await Transaction.findById(id), null);
  assert.equal((await call('delete', `/transactions/${id}`, an)).status, 404);
  assert.equal((await call('delete', '/transactions/abc', an)).status, 400);
});

test('danh mục có giao dịch thì không xóa được, xóa giao dịch rồi thì được', async () => {
  const { id } = (await create({})).body;
  assert.equal((await call('delete', `/categories/${food.id}`, an)).status, 409);
  await call('delete', `/transactions/${id}`, an);
  assert.equal((await call('delete', `/categories/${food.id}`, an)).status, 204);
});

test('danh sách: số trang sai thì báo lỗi tiếng Việt', async () => {
  for (const page of ['0', 'abc', '1.5']) {
    const res = await list({ page });
    assert.equal(res.status, 400, page);
    assert.deepEqual(res.body, { message: 'Dữ liệu gửi lên không hợp lệ' }, page);
  }
});

test('có người ghi giao dịch đúng lúc xóa danh mục thì danh mục được giữ lại', async (t) => {
  const deleteOne = Category.deleteOne.bind(Category);
  t.mock.method(Category, 'deleteOne', async (filter) => {
    await deleteOne(filter);
    await Transaction.create({
      walletId: an.wallet._id,
      userId: an.user._id,
      categoryId: food._id,
      type: 'expense',
      amount: 50000,
      date: '2026-01-15',
    });
  });
  assert.equal((await call('delete', `/categories/${food.id}`, an)).status, 409);
  assert.deepEqual((await Category.findById(food._id)).toObject(), food.toObject());
});

test('danh mục bị xóa đúng lúc ghi thì không để lại giao dịch', async (t) => {
  const createOne = Transaction.create.bind(Transaction);
  t.mock.method(Transaction, 'create', async (values) => {
    await Category.deleteOne({ _id: food._id });
    return createOne(values);
  });
  assert.equal((await create({})).status, 404);
  assert.equal(await Transaction.countDocuments({ walletId: an.wallet._id }), 0);
});

test('danh mục bị xóa đúng lúc sửa thì giao dịch giữ nguyên', async (t) => {
  const { id } = (await create({ note: 'cũ' })).body;
  const before = (await Transaction.findById(id)).toObject();
  const save = Transaction.prototype.save;
  t.mock.method(Transaction.prototype, 'save', async function () {
    await Category.deleteOne({ _id: salary._id });
    return save.call(this);
  });
  const body = { categoryId: salary.id, amount: 1, date: '2026-01-20', note: 'mới' };
  assert.equal((await call('put', `/transactions/${id}`, an, body)).status, 404);
  assert.deepEqual((await Transaction.findById(id)).toObject(), before);
});

test('ghi và xóa danh mục cùng lúc nhiều lần: không có giao dịch nào thiếu danh mục', async () => {
  const categories = await Category.find({ walletId: an.wallet._id });
  await Promise.all(
    categories.flatMap(({ id }) => [
      create({ categoryId: id }),
      call('delete', `/categories/${id}`, an),
      create({ categoryId: id }),
    ]),
  );
  const left = new Set((await Category.find({ walletId: an.wallet._id })).map(({ id }) => id));
  for (const { categoryId } of await Transaction.find({ walletId: an.wallet._id })) {
    assert.ok(left.has(String(categoryId)));
  }
});

test('người ngoài không xem, ghi, sửa, xóa, tải được', async () => {
  const { id } = (await create({ note: 'bí mật' })).body;
  const body = { categoryId: food.id, amount: 1, date: '2026-01-15' };
  const attempts = await Promise.all([
    list({}, binh),
    create({}, binh),
    call('put', `/transactions/${id}`, binh, body),
    call('delete', `/transactions/${id}`, binh),
    call('get', `/transactions/export?walletId=${an.wallet.id}&month=2026-01`, binh),
    preview('2026-01', binh),
  ]);
  for (const res of attempts) {
    assert.equal(res.status, 404);
    assert.ok(!res.text.includes('bí mật'));
  }
  assert.deepEqual(notes(await list()), ['bí mật']);
});

test('chưa đăng nhập thì mọi API đều từ chối', async () => {
  const { id } = (await create({})).body;
  const nobody = { token: '' };
  const attempts = await Promise.all([
    list({}, nobody),
    create({}, nobody),
    call('put', `/transactions/${id}`, nobody, {}),
    call('delete', `/transactions/${id}`, nobody),
    call('get', `/transactions/export?walletId=${an.wallet.id}&month=2026-01`, nobody),
    preview('2026-01', nobody),
  ]);
  for (const res of attempts) assert.equal(res.status, 401);
  assert.ok(await Transaction.findById(id));
});

test('ví đôi: cả hai cùng xem, nhưng chỉ người ghi mới sửa, xóa được', async () => {
  const em = await data.createUser(`em-${count}`);
  const wallet = await Wallet.create({ type: 'couple', members: [an.user._id, em.user._id] });
  const category = await Category.create({
    walletId: wallet._id,
    name: 'Hẹn hò',
    type: 'expense',
    icon: 'heart',
  });
  const { id } = (await create({ categoryId: category.id, note: 'xem phim' })).body;

  assert.deepEqual(notes(await list({ walletId: wallet.id }, em)), ['xem phim']);
  const body = { categoryId: category.id, amount: 1, date: '2026-01-15' };
  for (const res of [
    await call('put', `/transactions/${id}`, em, body),
    await call('delete', `/transactions/${id}`, em),
  ]) {
    assert.equal(res.status, 403);
    assert.equal(res.body.message, 'Chỉ người ghi mới sửa, xóa được');
  }
  assert.equal((await Transaction.findById(id)).amount, 50000);
  assert.equal((await call('put', `/transactions/${id}`, an, body)).status, 200);
});

// Tải file Excel rồi đọc lại nội dung
async function downloadExcel(month) {
  const res = await call('get', `/transactions/export?walletId=${an.wallet.id}&month=${month}`, an)
    .buffer()
    .parse((stream, done) => {
      const chunks = [];
      stream.on('data', (chunk) => chunks.push(chunk));
      stream.on('end', () => done(null, Buffer.concat(chunks)));
    });
  return { res, rows: res.status === 200 ? await readSheet(res.body) : null };
}

const preview = (month, user = an) =>
  call('get', `/transactions/export/preview?walletId=${an.wallet.id}&month=${month}`, user);

test('xem trước Excel: đúng nội dung, ô trống là chuỗi rỗng', async () => {
  await create({ date: '2026-01-31', note: 'Phở' });
  await create({ date: '2026-01-01', categoryId: salary.id, amount: 1000000 });
  await create({ date: '2026-02-01', note: 'tháng khác' });

  const res = await preview('2026-01');
  assert.equal(res.status, 200);
  assert.deepEqual(res.body, {
    fileName: 'giao-dich-2026-01.xlsx',
    sheetName: 'Tháng 01-2026',
    title: 'Giao dịch tháng 01/2026',
    headers: ['Ngày', 'Danh mục', 'Ghi chú', 'Thu', 'Chi'],
    rows: [
      ['2026-01-01', 'Lương', '', 1000000, ''],
      ['2026-01-31', 'Ăn uống', 'Phở', '', 50000],
    ],
    totals: [
      ['Tổng cộng', 1000000, 50000],
      ['Còn lại (thu trừ chi)', 950000],
    ],
  });
});

test('xem trước Excel: tháng trống không có dòng nào, tháng sai thì từ chối', async () => {
  const { body } = await preview('2026-03');
  assert.deepEqual(body.rows, []);
  assert.deepEqual(body.totals[0], ['Tổng cộng', 0, 0]);
  assert.equal((await preview('2026-3')).status, 400);
});

test('xem trước Excel giống hệt file tải về, kể cả khi chi vượt thu', async () => {
  await create({ date: '2026-01-02', note: '=1+1 "ngoặc" & <thẻ> 😀', amount: 999_999_999_999 });
  await create({ date: '2026-01-05', categoryId: salary.id, amount: 1 });
  const { body } = await preview('2026-01');
  const { rows } = await downloadExcel('2026-01');

  // Đổi bảng xem trước sang dạng đọc được từ file: ô trống là null, ô gộp để lại chỗ trống
  const blank = (value) => (value === '' ? null : value);
  const totalRow = ([label, ...cells]) => [label, null, null, ...cells, null].slice(0, 5).map(blank);
  assert.deepEqual(rows, [
    [body.title, null, null, null, null],
    [null, null, null, null, null],
    body.headers,
    ...body.rows.map(([date, ...cells]) => [new Date(date), ...cells.map(blank)]),
    ...body.totals.map(totalRow),
  ]);
  assert.equal(body.totals[1][1], 1 - 999_999_999_999);
});

test('tải Excel: đủ cột, đúng thứ tự ngày, có dòng tổng', async () => {
  await create({ date: '2026-01-31', note: '=1+1 "ngoặc" & <thẻ> 😀' });
  await create({ date: '2026-01-01', categoryId: salary.id, amount: 1000000 });
  await create({ date: '2026-02-01', note: 'tháng khác' });

  const { res, rows } = await downloadExcel('2026-01');
  assert.equal(res.status, 200);
  assert.match(res.headers['content-type'], /spreadsheetml\.sheet/);
  assert.equal(res.headers['content-disposition'], 'attachment; filename=giao-dich-2026-01.xlsx');
  assert.deepEqual(rows, [
    ['Giao dịch tháng 01/2026', null, null, null, null],
    [null, null, null, null, null],
    ['Ngày', 'Danh mục', 'Ghi chú', 'Thu', 'Chi'],
    [new Date('2026-01-01'), 'Lương', null, 1000000, null],
    [new Date('2026-01-31'), 'Ăn uống', '=1+1 "ngoặc" & <thẻ> 😀', null, 50000],
    ['Tổng cộng', null, null, 1000000, 50000],
    ['Còn lại (thu trừ chi)', null, null, 950000, null],
  ]);
});

test('tải Excel: tháng trống vẫn ra file hợp lệ, tháng sai thì từ chối', async () => {
  const { rows } = await downloadExcel('2026-03');
  assert.equal(rows.length, 5);
  assert.deepEqual(rows[3], ['Tổng cộng', null, null, 0, 0]);
  assert.equal((await downloadExcel('2026-3')).res.status, 400);
});

test('tải Excel: lấy hết giao dịch, không dừng ở 20 khoản', async () => {
  await Transaction.insertMany(
    Array.from({ length: 150 }, () => ({
      walletId: an.wallet._id,
      userId: an.user._id,
      categoryId: food._id,
      type: 'expense',
      amount: 1000,
      date: '2026-01-10',
    })),
  );
  const { rows } = await downloadExcel('2026-01');
  assert.equal(rows.length, 155);
  assert.equal(rows[153][4], 150000);
});
