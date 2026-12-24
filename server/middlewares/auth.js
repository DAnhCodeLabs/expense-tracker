import jwt from 'jsonwebtoken';
import Session from '../models/Session.js';

const SEVEN_DAYS = 7 * 24 * 60 * 60 * 1000;

const cookieOptions = {
  httpOnly: true, // JavaScript trên trang không đọc được token
  sameSite: 'lax', // Trang web khác không gửi kèm cookie này được
  secure: process.env.NODE_ENV === 'production', // Chỉ gửi qua HTTPS khi chạy thật
};

// Tạo phiên đăng nhập mới, trả về token để đặt vào cookie
export async function createSession(userId) {
  const session = await Session.create({ userId, expiresAt: new Date(Date.now() + SEVEN_DAYS) });
  return jwt.sign({ userId, sessionId: session.id }, process.env.JWT_SECRET, { expiresIn: '7d' });
}

export async function startSession(res, userId) {
  res.cookie('token', await createSession(userId), { ...cookieOptions, maxAge: SEVEN_DAYS });
}

// Xóa phiên của thiết bị này, nên token cũ dù bị ai lấy được cũng hết dùng được
export async function endSession(req, res) {
  const token = readToken(req);
  if (token) await Session.deleteOne({ _id: token.sessionId });
  res.clearCookie('token', cookieOptions);
}

// Đổi mật khẩu xong thì mọi thiết bị khác phải đăng nhập lại
export function endOtherSessions(req) {
  return Session.deleteMany({ userId: req.userId, _id: { $ne: req.sessionId } });
}

// Đặt trước các API cần đăng nhập. Sau bước này, req.userId là người đang gọi
export async function requireLogin(req, res, next) {
  const token = readToken(req);
  if (!token || !(await Session.exists({ _id: token.sessionId, userId: token.userId }))) {
    return res.status(401).json({ message: 'Bạn cần đăng nhập' });
  }
  req.userId = token.userId;
  req.sessionId = token.sessionId;
  next();
}

// Nội dung token trong cookie, là null nếu thiếu, giả mạo hoặc hết hạn
function readToken(req) {
  try {
    const token = jwt.verify(req.cookies.token, process.env.JWT_SECRET);
    // Token cấp trước khi có phiên đăng nhập thì không có sessionId
    return token.sessionId ? token : null;
  } catch {
    return null;
  }
}
