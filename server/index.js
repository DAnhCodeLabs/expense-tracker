import mongoose from 'mongoose';
import { app } from './app.js';

const { PORT = 5000, MONGODB_URI, JWT_SECRET } = process.env;
const MIN_SECRET_LENGTH = 32;

if (!MONGODB_URI || !JWT_SECRET) {
  console.error('Thiếu MONGODB_URI hoặc JWT_SECRET. Hãy sao chép server/.env.example thành server/.env.');
  process.exit(1);
}

// Khóa ngắn, như khóa mẫu trong .env.example, thì người khác đoán được và giả làm người dùng bất kỳ
if (JWT_SECRET.length < MIN_SECRET_LENGTH) {
  console.error(`JWT_SECRET cần ít nhất ${MIN_SECRET_LENGTH} ký tự ngẫu nhiên. Cách tạo khóa có trong server/.env.example.`);
  process.exit(1);
}

try {
  await mongoose.connect(MONGODB_URI);
  console.log('Đã kết nối MongoDB');
} catch (err) {
  console.error(`Không kết nối được MongoDB: ${err.message}`);
  process.exit(1);
}

// Chờ tạo xong index rồi mới nhận yêu cầu, vì index là thứ chống dữ liệu trùng
try {
  await Promise.all(Object.values(mongoose.models).map((model) => model.init()));
} catch (err) {
  console.error(`Không tạo được index: ${err.message}`);
  process.exit(1);
}

app.listen(PORT, (err) => {
  if (err) {
    console.error(`Không mở được cổng ${PORT}: ${err.message}`);
    process.exit(1);
  }
  console.log(`API: http://localhost:${PORT}`);
});
