// Chạy toàn bộ test trên database thật: sao lưu trước, chạy xong thì đối chiếu
import { spawnSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import mongoose from 'mongoose';

const backupFile = `.local/backup/${Date.now()}.json`;

async function readDatabase() {
  const data = {};
  for (const { name } of await mongoose.connection.db.listCollections().toArray()) {
    const documents = await mongoose.connection.db.collection(name).find().sort({ _id: 1 }).toArray();
    // Bảng rỗng coi như không có, vì Mongoose tự tạo sẵn bảng khi server chạy
    if (documents.length) data[name] = documents;
  }
  // Xếp theo tên để hai lần đọc so sánh được với nhau
  const sorted = Object.fromEntries(Object.entries(data).sort());
  return mongoose.mongo.BSON.EJSON.stringify(sorted, null, 2);
}

await mongoose.connect(process.env.MONGODB_URI);
const before = await readDatabase();
mkdirSync('.local/backup', { recursive: true });
writeFileSync(backupFile, before);
console.log(`Đã sao lưu database vào ${backupFile}`);

const results = ['test:server', 'test:client'].map(
  (script) => spawnSync(`npm run ${script}`, { stdio: 'inherit', shell: true }).status,
);

const unchanged = (await readDatabase()) === before;
await mongoose.disconnect();

if (unchanged) {
  rmSync(backupFile);
  console.log('\nDatabase giống hệt trước khi kiểm thử');
} else {
  console.error(`\nDatabase KHÁC trước khi kiểm thử. Bản sao lưu: ${backupFile}`);
  console.error('Có thể test chưa dọn hết, hoặc bạn đã dùng ứng dụng trong lúc test chạy');
}
process.exit(unchanged && results.every((status) => status === 0) ? 0 : 1);
