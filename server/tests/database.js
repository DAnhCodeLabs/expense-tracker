import { after, before } from 'node:test';
import mongoose from 'mongoose';
import { createTestData, MODELS } from './data.js';

// Kết nối database test, chạy xong thì xóa đúng những gì file test này đã tạo
export function useDatabase() {
  const data = createTestData();
  before(async () => {
    await mongoose.connect(process.env.MONGODB_URI);
    // Database mới tinh chưa có index chống trùng, phải chờ tạo xong
    await Promise.all(MODELS.map((model) => model.init()));
  });
  after(async () => {
    await data.clean();
    await mongoose.disconnect();
  });
  return data;
}
