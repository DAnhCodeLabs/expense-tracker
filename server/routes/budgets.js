import { Router } from 'express';
import { z } from 'zod';
import { getBudgets } from '../utils/budget.js';
import { amount, id, latestDate, month, nextMonth } from '../utils/fields.js';
import Budget from '../models/Budget.js';
import { findMyCategory, findMyWallet } from '../utils/wallet.js';

// Đặt trước được cho tháng sau, không xa hơn
const budgetMonth = month
  .refine((value) => value >= '2000-01', 'Tháng không hợp lệ')
  .refine((value) => value <= nextMonth(latestDate().slice(0, 7)), 'Chỉ đặt trước được cho tháng sau');

const listSchema = z.object({ walletId: id, month: budgetMonth });
const saveSchema = z.object({ categoryId: id, month: budgetMonth, limit: amount });
const removeSchema = z.object({ month: budgetMonth });

const NOT_FOUND = { message: 'Không tìm thấy danh mục' };

const router = Router();

router.get('/', async (req, res) => {
  const { walletId, month } = listSchema.parse(req.query);
  if (!(await findMyWallet(walletId, req.userId))) return res.status(404).json(NOT_FOUND);
  res.json(await getBudgets(walletId, month));
});

// Đặt hạn mức từ tháng này, giữ nguyên cho các tháng sau tới lần đổi tiếp theo
router.put('/', async (req, res) => {
  const { categoryId, month, limit } = saveSchema.parse(req.body);
  const category = await findMyCategory(categoryId, req.userId);
  if (!category) return res.status(404).json(NOT_FOUND);
  if (category.type !== 'expense') {
    return res.status(400).json({ message: 'Ngân sách chỉ đặt cho danh mục chi' });
  }
  if (category.hidden) return res.status(400).json({ message: 'Danh mục này đang ẩn' });

  await setLimit({ walletId: category.walletId, categoryId, month }, limit);
  res.status(204).end();
});

// Bỏ hạn mức từ tháng này trở đi. Các tháng trước giữ nguyên
router.delete('/:categoryId', async (req, res) => {
  const { month } = removeSchema.parse(req.query);
  const category = await findMyCategory(req.params.categoryId, req.userId);
  if (!category) return res.status(404).json(NOT_FOUND);

  const owner = { walletId: category.walletId, categoryId: category._id };
  await setLimit({ ...owner, month }, 0);
  await Budget.deleteMany({ ...owner, month: { $gt: month } });
  res.status(204).end();
});

function setLimit(filter, limit) {
  return Budget.updateOne(filter, { $set: { limit } }, { upsert: true, runValidators: true });
}

export default router;
