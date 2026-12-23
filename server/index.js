import mongoose from 'mongoose';
import { app } from './app.js';

const { PORT = 5000, MONGODB_URI, JWT_SECRET } = process.env;

if (!MONGODB_URI || !JWT_SECRET) {
  console.error('Thiếu MONGODB_URI hoặc JWT_SECRET. Hãy sao chép server/.env.example thành server/.env.');
  process.exit(1);
}

app.listen(PORT, (err) => {
  if (err) {
    console.error(`Không mở được cổng ${PORT}: ${err.message}`);
    process.exit(1);
  }
  console.log(`API: http://localhost:${PORT}`);
});

try {
  await mongoose.connect(MONGODB_URI);
  console.log('Đã kết nối MongoDB');
} catch (err) {
  console.error(`Không kết nối được MongoDB: ${err.message}`);
  process.exit(1);
}
