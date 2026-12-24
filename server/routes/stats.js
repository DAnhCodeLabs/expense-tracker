import { Router } from 'express';
import { z } from 'zod';
import { id, latestDate } from '../utils/fields.js';
import { getStats } from '../utils/stats.js';
import { findMyWallet } from '../utils/wallet.js';

const statsSchema = z.object({
  walletId: id,
  // Hôm nay theo máy người dùng, vì server có thể ở múi giờ khác
  today: z.iso
    .date('Ngày không hợp lệ')
    .refine((date) => date >= '2000-01-01' && date <= latestDate(), 'Ngày không hợp lệ'),
});

const router = Router();

// Số liệu cho trang Tổng quan
router.get('/', async (req, res) => {
  const { walletId, today } = statsSchema.parse(req.query);
  const wallet = await findMyWallet(walletId, req.userId);
  if (!wallet) return res.status(404).json({ message: 'Không tìm thấy ví' });
  res.json(await getStats(wallet, today, req.userId));
});

export default router;
