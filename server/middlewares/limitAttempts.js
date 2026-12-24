import { rateLimit } from 'express-rate-limit';

// Mỗi địa chỉ IP được thử 10 lần trong 15 phút. options: tùy chọn thêm của express-rate-limit
export function limitAttempts(options) {
  return rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    message: { message: 'Bạn thử quá nhiều lần. Hãy đợi 15 phút rồi thử lại' },
    ...options,
  });
}
