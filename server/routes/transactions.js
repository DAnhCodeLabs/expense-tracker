import { Router } from 'express';
import { z } from 'zod';
import { createMonthExcel } from '../utils/excel.js';
import { amount, id, latestDate, month } from '../utils/fields.js';
import Category from '../models/Category.js';
import Transaction from '../models/Transaction.js';
import {
  filterByMonth,
  filterByQuery,
  getDayTotals,
  getTotals,
} from '../utils/transactionQueries.js';
import { findMyCategory, findMyWallet } from '../utils/wallet.js';

const PAGE_SIZE = 20;

const monthSchema = z.object({ walletId: id, month });

const listSchema = monthSchema.extend({
  type: z.enum(['income', 'expense'], 'Loại không hợp lệ').optional(),
  categoryId: id.optional(),
  q: z.string().trim().normalize().max(50, 'Từ khóa quá dài').optional(),
  page: z.coerce.number().int().min(1).default(1),
});

const saveSchema = z.object({
  categoryId: id,
  amount,
  date: z.iso.date('Ngày không hợp lệ').refine((date) => date <= latestDate(), 'Không ghi cho ngày tương lai'),
  note: z.string().trim().normalize().max(200, 'Ghi chú tối đa 200 ký tự').default(''),
});

const NOT_FOUND = { message: 'Không tìm thấy giao dịch' };
const NO_CATEGORY = { message: 'Không tìm thấy danh mục' };

const router = Router();

router.get('/', async (req, res) => {
  const query = listSchema.parse(req.query);
  const { walletId, month, page } = query;
  if (!(await findMyWallet(walletId, req.userId))) return res.status(404).json(NOT_FOUND);

  const filter = filterByQuery(query);
  const [{ income, expense }, { count, dayTotals }, items] = await Promise.all([
    // Tổng của cả tháng, không phụ thuộc bộ lọc
    getTotals(filterByMonth(walletId, month)),
    getDayTotals(filter),
    Transaction.find(filter)
      .sort({ date: -1, _id: -1 })
      .skip((page - 1) * PAGE_SIZE)
      .limit(PAGE_SIZE),
  ]);

  res.json({ income, expense, count, dayTotals, items: items.map(toJson) });
});

router.get('/export', async (req, res) => {
  const { walletId, month } = monthSchema.parse(req.query);
  if (!(await findMyWallet(walletId, req.userId))) return res.status(404).json(NOT_FOUND);

  const [categories, transactions] = await Promise.all([
    Category.find({ walletId }),
    Transaction.find(filterByMonth(walletId, month)).sort({ date: 1, _id: 1 }),
  ]);
  const names = new Map(categories.map((category) => [category.id, category.name]));

  // Express tự đặt đúng kiểu file theo đuôi .xlsx
  res.attachment(`giao-dich-${month}.xlsx`);
  res.send(await createMonthExcel(month, transactions, names));
});

router.post('/', async (req, res) => {
  const values = saveSchema.parse(req.body);
  const category = await findMyCategory(values.categoryId, req.userId);
  if (!category) return res.status(404).json(NO_CATEGORY);
  if (category.hidden) return res.status(400).json({ message: 'Danh mục này đang ẩn' });

  const transaction = await Transaction.create({
    ...values,
    walletId: category.walletId,
    type: category.type,
    userId: req.userId,
  });
  // Danh mục vừa bị xóa trong lúc ghi: bỏ khoản này để không có giao dịch thiếu danh mục
  if (!(await Category.exists({ _id: category._id }))) {
    await Transaction.deleteOne({ _id: transaction._id });
    return res.status(404).json(NO_CATEGORY);
  }
  res.status(201).json(toJson(transaction));
});

router.put('/:id', async (req, res) => {
  const values = saveSchema.parse(req.body);
  const transaction = await findEditable(req, res);
  if (!transaction) return;

  const category = await Category.findOne({
    _id: values.categoryId,
    walletId: transaction.walletId,
  });
  if (!category) return res.status(404).json(NO_CATEGORY);
  // Khoản cũ được giữ danh mục đã ẩn của nó, nhưng không được chuyển sang danh mục ẩn khác
  if (category.hidden && !category._id.equals(transaction.categoryId)) {
    return res.status(400).json({ message: 'Danh mục này đang ẩn' });
  }

  const { categoryId, type, amount, date, note } = transaction;
  const oldValues = { categoryId, type, amount, date, note };
  transaction.set({ ...values, type: category.type });
  await transaction.save();
  // Danh mục mới vừa bị xóa trong lúc lưu: trả khoản này về như cũ
  if (!(await Category.exists({ _id: category._id }))) {
    transaction.set(oldValues);
    await transaction.save();
    return res.status(404).json(NO_CATEGORY);
  }
  res.json(toJson(transaction));
});

router.delete('/:id', async (req, res) => {
  const transaction = await findEditable(req, res);
  if (!transaction) return;
  await Transaction.deleteOne({ _id: transaction._id });
  res.status(204).end();
});

// Trả về giao dịch nếu người gọi được sửa. Nếu không thì tự trả lỗi và trả về null
async function findEditable(req, res) {
  const transaction = await Transaction.findById(req.params.id);
  if (!transaction || !(await findMyWallet(transaction.walletId, req.userId))) {
    res.status(404).json(NOT_FOUND);
    return null;
  }
  // Trong ví đôi, người kia xem được nhưng không sửa được
  if (!transaction.userId.equals(req.userId)) {
    res.status(403).json({ message: 'Chỉ người ghi mới sửa, xóa được' });
    return null;
  }
  return transaction;
}

function toJson({ id, categoryId, type, amount, date, note }) {
  return { id, categoryId, type, amount, date, note: note ?? '' };
}

export default router;
