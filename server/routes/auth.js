import { randomUUID } from 'node:crypto';
import bcrypt from 'bcryptjs';
import { Router } from 'express';
import { z } from 'zod';
import { endOtherSessions, endSession, requireLogin, startSession } from '../middlewares/auth.js';
import { limitAttempts } from '../middlewares/limitAttempts.js';
import User from '../models/User.js';
import { createPersonalWallet } from '../utils/wallet.js';

const email = z.string('Hãy nhập email').trim().toLowerCase().pipe(z.email('Email không hợp lệ'));

const newPassword = z
  .string('Hãy nhập mật khẩu')
  .min(8, 'Mật khẩu cần ít nhất 8 ký tự')
  // bcrypt bỏ qua phần vượt quá 72 byte
  .refine((value) => Buffer.byteLength(value) <= 72, 'Mật khẩu quá dài');

const registerSchema = z.object({
  name: z.string('Hãy nhập tên').trim().min(1, 'Hãy nhập tên').max(50, 'Tên tối đa 50 ký tự'),
  email,
  password: newPassword,
});

const loginSchema = z.object({
  email,
  password: z.string('Hãy nhập mật khẩu').min(1, 'Hãy nhập mật khẩu'),
});

const changePasswordSchema = z
  .object({ currentPassword: z.string('Hãy nhập mật khẩu hiện tại').min(1, 'Hãy nhập mật khẩu hiện tại'), newPassword })
  .refine((data) => data.newPassword !== data.currentPassword, 'Mật khẩu mới phải khác mật khẩu hiện tại');

// Chống tạo tài khoản hàng loạt
const registerLimiter = limitAttempts();
// Chống dò mật khẩu. Đăng nhập đúng thì không tính lượt
const loginLimiter = limitAttempts({ skipSuccessfulRequests: true });
// Kẻ dò mật khẩu có thể đổi địa chỉ IP liên tục, nên đếm thêm theo từng email
const accountLimiter = limitAttempts({
  limit: 20,
  skipSuccessfulRequests: true,
  keyGenerator: (req) => String(req.body?.email).trim().toLowerCase().slice(0, 254),
});

// Người mượn được máy đang đăng nhập cũng không dò được mật khẩu hiện tại
const passwordLimiter = limitAttempts({
  skipSuccessfulRequests: true,
  keyGenerator: (req) => req.userId,
});

// Mã băm không ứng với mật khẩu của ai, để so sánh khi email không tồn tại
const FAKE_HASH = bcrypt.hashSync(randomUUID(), 10);

const WRONG_PASSWORD = { message: 'Mật khẩu hiện tại không đúng' };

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

  await startSession(res, user._id);
  res.status(201).json({ name: user.name, email: user.email });
});

router.post('/login', loginLimiter, accountLimiter, async (req, res) => {
  const { email, password } = loginSchema.parse(req.body);

  const user = await User.findOne({ email }).select('+passwordHash');
  // Email không tồn tại vẫn so mật khẩu, để thời gian trả lời không tiết lộ email nào có tài khoản
  const isCorrect = await bcrypt.compare(password, user?.passwordHash ?? FAKE_HASH);
  if (!user || !isCorrect) {
    return res.status(401).json({ message: 'Email hoặc mật khẩu không đúng' });
  }

  await startSession(res, user._id);
  res.json({ name: user.name, email: user.email });
});

router.post('/logout', async (req, res) => {
  await endSession(req, res);
  res.status(204).end();
});

// Đổi mật khẩu. Thiết bị đang dùng vẫn đăng nhập, các thiết bị khác phải đăng nhập lại
router.put('/password', requireLogin, passwordLimiter, async (req, res) => {
  const { currentPassword, newPassword } = changePasswordSchema.parse(req.body);

  const user = await User.findById(req.userId).select('+passwordHash');
  const isCorrect = user && (await bcrypt.compare(currentPassword, user.passwordHash));
  if (!isCorrect) return res.status(403).json(WRONG_PASSWORD);

  // Kèm mã băm cũ trong điều kiện: hai lần đổi tới cùng lúc thì chỉ một lần được nhận
  const { matchedCount } = await User.updateOne(
    { _id: user._id, passwordHash: user.passwordHash },
    { passwordHash: await bcrypt.hash(newPassword, 10) },
  );
  if (matchedCount === 0) return res.status(403).json(WRONG_PASSWORD);

  await endOtherSessions(req);
  res.status(204).end();
});

router.get('/me', requireLogin, async (req, res) => {
  const user = await User.findById(req.userId);
  if (!user) return res.status(401).json({ message: 'Bạn cần đăng nhập' });
  res.json({ name: user.name, email: user.email });
});

export default router;
