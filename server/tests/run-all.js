// Chạy toàn bộ test trên một database test mới tinh, xong thì xóa database đó
import { spawnSync } from 'node:child_process';
import mongoose from 'mongoose';
import './env.js';

async function dropDatabase() {
  await mongoose.connect(process.env.MONGODB_URI);
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
}

await dropDatabase();
const results = ['test:server', 'test:client'].map(
  (script) => spawnSync(`npm run ${script}`, { stdio: 'inherit', shell: true }).status,
);
await dropDatabase();

process.exit(results.every((status) => status === 0) ? 0 : 1);
