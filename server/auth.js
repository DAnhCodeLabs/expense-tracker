import jwt from 'jsonwebtoken';

const SEVEN_DAYS = 7 * 24 * 60 * 60 * 1000;

const cookieOptions = {
  httpOnly: true, // JavaScript trên trang không đọc được token
  sameSite: 'lax', // Trang web khác không gửi kèm cookie này được
  secure: process.env.NODE_ENV === 'production', // Chỉ gửi qua HTTPS khi chạy thật
};

export function startSession(res, userId) {
  const token = jwt.sign({ userId }, process.env.JWT_SECRET, { expiresIn: '7d' });
  res.cookie('token', token, { ...cookieOptions, maxAge: SEVEN_DAYS });
}

export function endSession(res) {
  res.clearCookie('token', cookieOptions);
}

// Đặt trước các API cần đăng nhập. Sau bước này, req.userId là người đang gọi
export function requireLogin(req, res, next) {
  try {
    req.userId = jwt.verify(req.cookies.token, process.env.JWT_SECRET).userId;
  } catch {
    return res.status(401).json({ message: 'Bạn cần đăng nhập' });
  }
  next();
}
