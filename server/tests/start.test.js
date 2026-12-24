// Chạy hẳn server/index.js như khi dùng thật
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import path from 'node:path';
import { test } from 'node:test';
import mongoose from 'mongoose';
import Budget from '../models/Budget.js';
import Category from '../models/Category.js';
import Session from '../models/Session.js';
import Transaction from '../models/Transaction.js';
import User from '../models/User.js';
import Wallet from '../models/Wallet.js';

// Các model server đang dùng. Khi thêm API thanh toán thì thêm Settlement
const USED_MODELS = [Budget, Category, Session, Transaction, User, Wallet];

const root = path.join(import.meta.dirname, '..', '..');
const GOOD_SECRET = 'x'.repeat(32);

function run(args, env) {
  const child = spawn(process.execPath, args, { cwd: root, env: { ...process.env, ...env } });
  child.output = '';
  for (const stream of [child.stdout, child.stderr]) stream.on('data', (text) => (child.output += text));
  return child;
}

for (const [reason, secret] of [
  ['thiếu khóa', ''],
  ['khóa mẫu trong .env.example', 'thay-bang-chuoi-ngau-nhien'],
  ['khóa 31 ký tự', 'x'.repeat(31)],
]) {
  test(`không chạy khi ${reason}`, async () => {
    const child = run(['server/index.js'], { JWT_SECRET: secret, PORT: '0' });
    const [code] = await once(child, 'close');
    assert.equal(code, 1);
    assert.match(child.output, /JWT_SECRET/);
  });
}

test('database mới tinh: có đủ index rồi mới nhận yêu cầu', async () => {
  const uri = new URL(process.env.MONGODB_URI);
  uri.pathname = `/start-${randomUUID().slice(0, 8)}-test`;
  const child = run(['server/index.js'], { MONGODB_URI: uri.href, JWT_SECRET: GOOD_SECRET, PORT: '0' });
  const closed = once(child, 'close');
  const db = await mongoose.createConnection(uri.href).asPromise();
  try {
    await Promise.race([
      closed.then(() => assert.fail(child.output)),
      (async () => {
        while (!child.output.includes('API:')) await once(child.stdout, 'data');
      })(),
    ]);
    for (const model of USED_MODELS) {
      const indexes = await db.collection(model.collection.name).indexes();
      // Cộng 1 vì MongoDB luôn có sẵn index cho _id
      assert.equal(indexes.length, model.schema.indexes().length + 1, model.modelName);
    }
  } finally {
    child.kill();
    await closed;
    await db.dropDatabase();
    await db.close();
  }
});

test('không chịu chạy test trên database không có đuôi -test', async () => {
  const child = run(['server/tests/env.js'], { TEST_MONGODB_URI: 'mongodb://127.0.0.1/expense-tracker' });
  const [code] = await once(child, 'close');
  assert.notEqual(code, 0);
  assert.match(child.output, /-test/);
});
