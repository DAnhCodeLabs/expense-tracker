import cookieParser from 'cookie-parser';
import express from 'express';
import helmet from 'helmet';
import mongoose from 'mongoose';
import { z, ZodError } from 'zod';
import { requireLogin } from './middlewares/auth.js';
import { serveClient } from './utils/serveClient.js';
import { ReadOnlyWalletError } from './utils/wallet.js';
import authRoutes from './routes/auth.js';
import budgetRoutes from './routes/budgets.js';
import categoryRoutes from './routes/categories.js';
import settlementRoutes from './routes/settlements.js';
import statsRoutes from './routes/stats.js';
import transactionRoutes from './routes/transactions.js';
import walletRoutes from './routes/wallets.js';

// Thông báo dùng cho những chỗ schema không tự ghi, thay cho tiếng Anh có sẵn của Zod
z.config({ customError: () => 'Dữ liệu gửi lên không hợp lệ' });

export const app = express();

// Số proxy đứng trước server, để biết đúng IP từng người khi giới hạn số lần đăng nhập.
// Không có proxy mà bật thì người dùng tự khai được IP giả, nên mặc định là 0
app.set('trust proxy', Number(process.env.TRUST_PROXY) || 0);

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
app.use('/api/budgets', requireLogin, budgetRoutes);
app.use('/api/stats', requireLogin, statsRoutes);
app.use('/api/settlements', requireLogin, settlementRoutes);

app.use('/api', (req, res) => {
  res.status(404).json({ message: 'Không tìm thấy API này' });
});

// Khi lập trình thì Vite lo phần giao diện
if (process.env.NODE_ENV === 'production') serveClient(app);

// Mọi lỗi trong các route đều về đây. Express nhận ra hàm xử lý lỗi nhờ đủ 4 tham số
app.use((err, req, res, next) => {
  if (err instanceof ZodError) {
    return res.status(400).json({ message: err.issues[0].message });
  }
  if (err instanceof ReadOnlyWalletError) {
    return res.status(403).json({ message: err.message });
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
