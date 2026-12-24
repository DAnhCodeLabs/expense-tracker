import { Router } from 'express';
import { z } from 'zod';
import { getPartner } from '../utils/coupleWallet.js';
import { getShares } from '../utils/debt.js';
import { buildCoupleSheet, buildMonthSheet, createExcel } from '../utils/excel.js';
import { amount, date, id, month } from '../utils/fields.js';
import Category from '../models/Category.js';
import Transaction from '../models/Transaction.js';
import User from '../models/User.js';
import {
  filterByMonth,
  filterByQuery,
  getDayTotals,
  getTotals,
} from '../utils/transactionQueries.js';
import { findMyCategory, findMyWallet, findMyWalletToEdit } from '../utils/wallet.js';

const PAGE_SIZE = 20;

const monthSchema = z.object({ walletId: id, month });

const listSchema = monthSchema.extend({
  type: z.enum(['income', 'expense'], 'Loại không hợp lệ').optional(),
  categoryId: id.optional(),
  payer: z.enum(['mine', 'partner'], 'Người trả không hợp lệ').optional(),
  q: z.string().trim().normalize().max(50, 'Từ khóa quá dài').optional(),
  page: z.coerce.number().int().min(1).default(1),
});

const saveSchema = z.object({
  categoryId: id,
  amount,
  date,
  note: z.string().trim().normalize().max(200, 'Ghi chú tối đa 200 ký tự').default(''),
});

const NOT_FOUND = { message: 'Không tìm thấy giao dịch' };
const NO_CATEGORY = { message: 'Không tìm thấy danh mục' };

const router = Router();

router.get('/', async (req, res) => {
  const query = listSchema.parse(req.query);
  const { walletId, month, page } = query;
  const wallet = await findMyWallet(walletId, req.userId);
  if (!wallet) return res.status(404).json(NOT_FOUND);

  const isCouple = wallet.type === 'couple';
  const inMonth = filterByMonth(walletId, month);
  const filter = filterByQuery(query, req.userId);
  const [totals, { count, dayTotals }, items] = await Promise.all([
    // Tổng của cả tháng, không phụ thuộc bộ lọc. Ví đôi thì tính theo người trả
    isCouple ? getShares(Transaction, inMonth, req.userId) : getTotals(inMonth),
    getDayTotals(filter),
    Transaction.find(filter)
      .sort({ date: -1, _id: -1 })
      .skip((page - 1) * PAGE_SIZE)
      .limit(PAGE_SIZE),
  ]);

  res.json({
    ...totals,
    count,
    dayTotals,
    items: items.map((item) =>
      isCouple ? { ...toJson(item), isMine: item.userId.equals(req.userId) } : toJson(item),
    ),
  });
});

// Xem trước nội dung file Excel ngay trên trang web
router.get('/export/preview', async (req, res) => {
  const sheet = await buildSheet(req);
  if (!sheet) return res.status(404).json(NOT_FOUND);
  res.json(sheet);
});

router.get('/export', async (req, res) => {
  const sheet = await buildSheet(req);
  if (!sheet) return res.status(404).json(NOT_FOUND);
  // Express tự đặt đúng kiểu file theo đuôi .xlsx
  res.attachment(sheet.fileName);
  res.send(await createExcel(sheet));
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
  if (!transaction || !(await findMyWalletToEdit(transaction.walletId, req.userId))) {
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

// Nội dung bảng Excel của tháng được yêu cầu, null nếu người gọi không có trong ví
async function buildSheet(req) {
  const { walletId, month } = monthSchema.parse(req.query);
  const wallet = await findMyWallet(walletId, req.userId);
  if (!wallet) return null;

  const [categories, transactions] = await Promise.all([
    Category.find({ walletId }),
    Transaction.find(filterByMonth(walletId, month)).sort({ date: 1, _id: 1 }),
  ]);
  const names = new Map(categories.map((category) => [category.id, category.name]));
  if (wallet.type === 'personal') return buildMonthSheet(month, transactions, names);

  const [me, partner] = await Promise.all([User.findById(req.userId), getPartner(wallet, req.userId)]);
  const people = { myId: me._id, myName: me.name, partnerName: partner?.name ?? 'Người kia' };
  return buildCoupleSheet(month, transactions, names, people);
}

function toJson({ id, categoryId, type, amount, date, note }) {
  return { id, categoryId, type, amount, date, note: note ?? '' };
}

export default router;
