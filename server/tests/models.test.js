import assert from 'node:assert/strict';
import { test } from 'node:test';
import Budget from '../models/Budget.js';
import Category from '../models/Category.js';
import Settlement from '../models/Settlement.js';
import Transaction from '../models/Transaction.js';
import User from '../models/User.js';
import Wallet from '../models/Wallet.js';
import { useDatabase } from './database.js';

const { email, newId } = useDatabase();
const code = () => crypto.randomUUID();
const DUPLICATE = { code: 11000 };
const invalid = (field) => (err) => {
  assert.equal(err.name, 'ValidationError');
  assert.deepEqual(Object.keys(err.errors), [field]);
  return true;
};

const transaction = () => ({
  walletId: newId(),
  userId: newId(),
  categoryId: newId(),
  type: 'expense',
  amount: 50000,
  date: '2026-12-31',
});

test('User: truy vấn thường không trả về mật khẩu', async () => {
  const { _id } = await User.create({ name: 'An', email: email('an'), passwordHash: 'x' });
  assert.equal((await User.findById(_id)).passwordHash, undefined);
  assert.equal((await User.findById(_id).select('+passwordHash')).passwordHash, 'x');
});

test('Wallet: mỗi người chỉ có một ví cá nhân và một ví đôi', async () => {
  const members = [newId()];
  await Wallet.create({ type: 'personal', members });
  await Wallet.create({ type: 'couple', members, inviteCode: code() });
  await assert.rejects(Wallet.create({ type: 'personal', members }), DUPLICATE);
  await assert.rejects(Wallet.create({ type: 'couple', members, inviteCode: code() }), DUPLICATE);
});

test('Wallet: nhiều ví cùng không có mã mời, nhưng mã mời thì không trùng', async () => {
  await Wallet.create({ type: 'personal', members: [newId()] });
  await Wallet.create({ type: 'personal', members: [newId()] });
  const inviteCode = code();
  await Wallet.create({ type: 'couple', members: [newId()], inviteCode });
  await assert.rejects(
    Wallet.create({ type: 'couple', members: [newId()], inviteCode }),
    DUPLICATE,
  );
});

test('Category: không trùng tên trong một ví, ví khác thì được', async () => {
  const category = { walletId: newId(), name: 'Ăn uống', type: 'expense', icon: 'coffee' };
  const saved = await Category.create(category);
  assert.equal(saved.hidden, false);
  await Category.create({ ...category, walletId: newId() });
  await assert.rejects(Category.create(category), DUPLICATE);
  await assert.rejects(Category.create({ ...category, name: 'ăn UỐNG' }), DUPLICATE);
  await Category.create({ ...category, name: 'Bàn' });
  await Category.create({ ...category, name: 'Bán' });
});

test('Budget: mỗi danh mục một ngân sách mỗi tháng', async () => {
  const budget = { walletId: newId(), categoryId: newId(), month: '2026-12', limit: 1000000 };
  await Budget.create(budget);
  await Budget.create({ ...budget, month: '2027-01' });
  await assert.rejects(Budget.create(budget), DUPLICATE);
  await assert.rejects(Budget.create({ ...budget, month: '12/2026' }), invalid('month'));
});

test('Transaction: lưu được khoản hợp lệ', async () => {
  const saved = await Transaction.create({ ...transaction(), note: '  phở  ' });
  assert.equal(saved.note, 'phở');
  assert.equal(saved.amount, 50000);
});

const invalidTransactions = [
  ['walletId', undefined],
  ['userId', undefined],
  ['categoryId', undefined],
  ['type', 'khac'],
  ['amount', 0],
  ['amount', -5000],
  ['amount', 1.5],
  ['date', '31/12/2026'],
  ['note', 'a'.repeat(201)],
];
for (const [field, value] of invalidTransactions) {
  test(`Transaction: từ chối ${field} = ${String(value).slice(0, 12)}`, async () => {
    await assert.rejects(Transaction.create({ ...transaction(), [field]: value }), invalid(field));
  });
}

test('Settlement: số tiền phải là số nguyên dương', async () => {
  const settlement = { walletId: newId(), userId: newId(), amount: 200000, date: '2026-12-31' };
  await Settlement.create(settlement);
  await assert.rejects(Settlement.create({ ...settlement, amount: 0 }), invalid('amount'));
  await assert.rejects(Settlement.create({ ...settlement, amount: 0.5 }), invalid('amount'));
});
