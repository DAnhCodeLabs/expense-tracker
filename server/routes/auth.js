import bcrypt from 'bcryptjs';
import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import { endSession, requireLogin, startSession } from '../middlewares/auth.js';
import User from '../models/User.js';
import { createPersonalWallet } from '../utils/wallet.js';

const email = z.string('Hãy nhập email').trim().toLowerCase().pipe(z.email('Email không hợp lệ'));

const registerSchema = z.object({
  name: z.string('Hãy nhập tên').trim().min(1, 'Hãy nhập tên').max(50, 'Tên tối đa 50 ký tự'),
  email,
  password: z
    .string('Hãy nhập mật khẩu')
    .min(8, 'Mật khẩu cần ít nhất 8 ký tự')
    // bcrypt bỏ qua phần vượt quá 72 byte
    .refine((value) => Buffer.byteLength(value) <= 72, 'Mật khẩu quá dài'),
});

const loginSchema = z.object({
  email,
  password: z.string('Hãy nhập mật khẩu').min(1, 'Hãy nhập mật khẩu'),
});

const LIMIT = {
  windowMs: 15 * 60 * 1000,
  limit: 10,
  message: { message: 'Bạn thử quá nhiều lần. Hãy đợi 15 phút rồi thử lại' },
};
// Chống tạo tài khoản hàng loạt
const registerLimiter = rateLimit(LIMIT);
// Chống dò mật khẩu. Đăng nhập đúng thì không tính lượt
const loginLimiter = rateLimit({ ...LIMIT, skipSuccessfulRequests: true });

const router = Router();

router.post('/register', registerLimiter, async (req, res) => {
  const { name, email, password } = registerSchema.parse(req.body);

  if (await User.exists({ email })) {
    return res.status(409).json({ message: 'Email này đã được đăng ký' });
  }

  const user = await User.create({ name, email, passwordHash: await bcrypt.hash(password, 10) });
  try {
    await createPersonalWallet(user._id);
  } catch (err) {
    // Không để lại tài khoản thiếu ví
    await User.deleteOne({ _id: user._id });
    throw err;
  }

  startSession(res, user._id);
  res.status(201).json({ name: user.name, email: user.email });
});

router.post('/login', loginLimiter, async (req, res) => {
  const { email, password } = loginSchema.parse(req.body);

  const user = await User.findOne({ email }).select('+passwordHash');
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    return res.status(401).json({ message: 'Email hoặc mật khẩu không đúng' });
  }

  startSession(res, user._id);
  res.json({ name: user.name, email: user.email });
});

router.post('/logout', (req, res) => {
  endSession(res);
  res.status(204).end();
});

router.get('/me', requireLogin, async (req, res) => {
  const user = await User.findById(req.userId);
  if (!user) return res.status(401).json({ message: 'Bạn cần đăng nhập' });
  res.json({ name: user.name, email: user.email });
});

export default router;
