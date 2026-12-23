import cookieParser from 'cookie-parser';
import express from 'express';
import helmet from 'helmet';
import mongoose from 'mongoose';
import { ZodError } from 'zod';
import { requireLogin } from './auth.js';
import authRoutes from './routes/auth.js';
import categoryRoutes from './routes/categories.js';
import transactionRoutes from './routes/transactions.js';
import walletRoutes from './routes/wallets.js';

export const app = express();

app.use(helmet());
app.use(express.json());
app.use(cookieParser());

app.get('/api/health', (req, res) => {
  const connected = mongoose.connection.readyState === 1;
  res.status(connected ? 200 : 503).json({
    server: 'ok',
    database: connected ? 'ok' : 'disconnected',
  });
});

app.use('/api/auth', authRoutes);
app.use('/api/wallets', requireLogin, walletRoutes);
app.use('/api/categories', requireLogin, categoryRoutes);
app.use('/api/transactions', requireLogin, transactionRoutes);

app.use('/api', (req, res) => {
  res.status(404).json({ message: 'Không tìm thấy API này' });
});

// Mọi lỗi trong các route đều về đây. Express nhận ra hàm xử lý lỗi nhờ đủ 4 tham số
app.use((err, req, res, next) => {
  if (err instanceof ZodError) {
    return res.status(400).json({ message: err.issues[0].message });
  }
  // Mã 11000: MongoDB từ chối vì trùng dữ liệu
  if (err.code === 11000) {
    return res.status(409).json({ message: 'Dữ liệu này đã tồn tại' });
  }
  // Lỗi do phía gửi: mã id sai dạng (CastError), hoặc JSON sai cú pháp
  if (err.name === 'CastError' || (err.status >= 400 && err.status < 500)) {
    return res.status(err.status ?? 400).json({ message: 'Dữ liệu gửi lên không hợp lệ' });
  }
  console.error(err);
  res.status(500).json({ message: 'Máy chủ gặp lỗi. Hãy thử lại sau' });
});
