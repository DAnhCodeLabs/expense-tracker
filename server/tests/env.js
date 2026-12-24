// Nạp trước mọi test: chuyển sang database riêng, không bao giờ đụng tới database của ứng dụng.
// Đổi nơi chạy bằng TEST_MONGODB_URI
const uri = process.env.TEST_MONGODB_URI ?? 'mongodb://127.0.0.1:27017/expense-tracker-test';

// Database này bị xóa sạch khi chạy npm test, nên tên phải nói rõ là để test
if (!new URL(uri).pathname.endsWith('-test')) {
  throw new Error('Tên database trong TEST_MONGODB_URI phải kết thúc bằng "-test"');
}

process.env.MONGODB_URI = uri;
process.env.JWT_SECRET = 'khoa-chi-dung-khi-kiem-thu-0123456789';
