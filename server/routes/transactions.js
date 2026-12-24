import { Router } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import { createMonthExcel } from '../excel.js';
import Category from '../models/Category.js';
import Transaction from '../models/Transaction.js';
import { findMyCategory, findMyWallet } from '../wallet.js';

const PAGE_SIZE = 20;
const MAX_AMOUNT = 999_999_999_999;

const id = z
  .string('Thiếu mã')
  .regex(/^[0-9a-f]{24}$/i, 'Mã không hợp lệ')
  .transform((value) => new mongoose.Types.ObjectId(value));

const monthSchema = z.object({
  walletId: id,
  month: z.string('Hãy chọn tháng').regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Tháng không hợp lệ'),
});

const listSchema = monthSchema.extend({
  type: z.enum(['income', 'expense'], 'Loại không hợp lệ').optional(),
  categoryId: id.optional(),
  q: z.string().trim().normalize().max(50, 'Từ khóa quá dài').optional(),
  page: z.coerce.number().int().min(1).default(1),
});

const saveSchema = z.object({
  categoryId: id,
  amount: z
    .int('Số tiền phải là số nguyên')
    .min(1, 'Số tiền phải lớn hơn 0')
    .max(MAX_AMOUNT, 'Số tiền quá lớn'),
  date: z.iso.date('Ngày không hợp lệ').refine((date) => date <= latestDate(), 'Không ghi cho ngày tương lai'),
  note: z.string().trim().normalize().max(200, 'Ghi chú tối đa 200 ký tự').default(''),
});

const NOT_FOUND = { message: 'Không tìm thấy giao dịch' };
const NO_CATEGORY = { message: 'Không tìm thấy danh mục' };

const router = Router();

router.get('/', async (req, res) => {
  const { walletId, month, type, categoryId, q, page } = listSchema.parse(req.query);
  if (!(await findMyWallet(walletId, req.userId))) return res.status(404).json(NOT_FOUND);

  const inMonth = filterByMonth(walletId, month);
  const filter = { ...inMonth };
  if (type) filter.type = type;
  if (categoryId) filter.categoryId = categoryId;
  if (q) filter.note = { $regex: escapeRegex(q), $options: 'i' };

  const [totals, days, items] = await Promise.all([
    // Tổng thu, chi của cả tháng, không phụ thuộc bộ lọc
    Transaction.aggregate([
      { $match: inMonth },
      { $group: { _id: '$type', total: { $sum: '$amount' } } },
    ]),
    // Tổng từng ngày của mọi khoản tìm được, không chỉ của trang đang xem
    Transaction.aggregate([
      { $match: filter },
      {
        $group: {
          _id: '$date',
          count: { $sum: 1 },
          total: {
            $sum: { $cond: [{ $eq: ['$type', 'income'] }, '$amount', { $multiply: ['$amount', -1] }] },
          },
        },
      },
    ]),
    Transaction.find(filter)
      .sort({ date: -1, _id: -1 })
      .skip((page - 1) * PAGE_SIZE)
      .limit(PAGE_SIZE),
  ]);

  res.json({
    income: totals.find((item) => item._id === 'income')?.total ?? 0,
    expense: totals.find((item) => item._id === 'expense')?.total ?? 0,
    count: days.reduce((sum, day) => sum + day.count, 0),
    dayTotals: Object.fromEntries(days.map((day) => [day._id, day.total])),
    items: items.map(toJson),
  });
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
  transaction.set({ ...values, type: category.type });
  await transaction.save();
  // Danh mục mới vừa bị xóa trong lúc lưu: trả khoản này về như cũ
  if (!(await Category.exists({ _id: category._id }))) {
    transaction.set({ categoryId, type, amount, date, note });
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

// date là chuỗi YYYY-MM-DD nên so sánh như chữ. Tháng ngắn hơn 31 ngày vẫn đúng
function filterByMonth(walletId, month) {
  return { walletId, date: { $gte: `${month}-01`, $lte: `${month}-31` } };
}

// Hôm nay theo múi giờ sớm nhất thế giới (UTC+14), để không chặn nhầm người ở nước khác
function latestDate() {
  return new Date(Date.now() + 14 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

// Để dấu chấm, dấu hỏi... trong từ khóa được hiểu là chữ thường, không phải ký hiệu tìm kiếm
function escapeRegex(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function toJson({ id, categoryId, type, amount, date, note }) {
  return { id, categoryId, type, amount, date, note: note ?? '' };
}

export default router;
