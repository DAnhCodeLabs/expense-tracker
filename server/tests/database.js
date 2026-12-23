import { after, before } from 'node:test';
import mongoose from 'mongoose';
import { createTestData } from './data.js';

// Kết nối database thật, chạy xong thì xóa đúng những gì file test này đã tạo
export function useDatabase() {
  const data = createTestData();
  before(() => mongoose.connect(process.env.MONGODB_URI));
  after(async () => {
    await data.clean();
    await mongoose.disconnect();
  });
  return data;
}
