import { Router } from 'express';
import { z } from 'zod';
import Budget from '../models/Budget.js';
import Category, { VIETNAMESE } from '../models/Category.js';
import Transaction from '../models/Transaction.js';
import { findMyCategory, findMyWallet, findMyWalletToEdit } from '../utils/wallet.js';

const name = z
  .string('Hãy nhập tên danh mục')
  .trim()
  .min(1, 'Hãy nhập tên danh mục')
  .max(30, 'Tên danh mục tối đa 30 ký tự');
const icon = z.string('Hãy chọn biểu tượng').regex(/^[a-z]{1,20}$/, 'Biểu tượng không hợp lệ');
const walletId = z.string('Thiếu mã ví');

const listSchema = z.object({ walletId });
const createSchema = z.object({
  walletId,
  name,
  icon,
  type: z.enum(['income', 'expense'], 'Hãy chọn khoản chi hoặc khoản thu'),
});
// Không có type: đổi chi thành thu sẽ làm sai các giao dịch cũ
const updateSchema = z.object({ name, icon, hidden: z.boolean('Thiếu trạng thái ẩn hiện') });

const NOT_FOUND = { message: 'Không tìm thấy danh mục' };

const router = Router();

router.get('/', async (req, res) => {
  const { walletId } = listSchema.parse(req.query);
  if (!(await findMyWallet(walletId, req.userId))) return res.status(404).json(NOT_FOUND);

  const categories = await Category.find({ walletId }).sort({ _id: 1 });
  res.json(categories.map(toJson));
});

router.post('/', async (req, res) => {
  const values = createSchema.parse(req.body);
  const wallet = await findMyWalletToEdit(values.walletId, req.userId);
  if (!wallet) return res.status(404).json(NOT_FOUND);
  if (wallet.type === 'couple' && values.type === 'income') {
    return res.status(400).json({ message: 'Ví đôi chỉ ghi khoản chi' });
  }

  const duplicate = await findDuplicate(values);
  if (duplicate) return res.status(409).json({ message: duplicateMessage(duplicate) });

  res.status(201).json(toJson(await Category.create(values)));
});

router.put('/:id', async (req, res) => {
  const changes = updateSchema.parse(req.body);
  const category = await findMyCategory(req.params.id, req.userId);
  if (!category) return res.status(404).json(NOT_FOUND);

  const { _id, walletId, type } = category;
  const duplicate = await findDuplicate({ _id, walletId, type, name: changes.name });
  if (duplicate) return res.status(409).json({ message: duplicateMessage(duplicate) });

  category.set(changes);
  res.json(toJson(await category.save()));
});

router.delete('/:id', async (req, res) => {
  const category = await findMyCategory(req.params.id, req.userId);
  if (!category) return res.status(404).json(NOT_FOUND);

  const { _id, walletId, name } = category;
  if (await Transaction.exists({ walletId, categoryId: _id })) {
    return res.status(409).json(inUse(name));
  }

  await Category.deleteOne({ _id });
  // Có người vừa ghi vào danh mục này trong lúc xóa: đặt danh mục trở lại
  if (await Transaction.exists({ walletId, categoryId: _id })) {
    await Category.create(category.toObject());
    return res.status(409).json(inUse(name));
  }
  await Budget.deleteMany({ walletId, categoryId: _id });
  res.status(204).end();
});

function findDuplicate({ _id, walletId, type, name }) {
  return Category.findOne({ _id: { $ne: _id }, walletId, type, name }).collation(VIETNAMESE);
}

function inUse(name) {
  return { message: `"${name}" đang có giao dịch nên không xóa được` };
}

function duplicateMessage({ hidden }) {
  return hidden
    ? 'Danh mục này đang ẩn. Hãy hiện lại thay vì tạo mới'
    : 'Bạn đã có danh mục tên này';
}

function toJson({ id, name, type, icon, hidden }) {
  return { id, name, type, icon, hidden };
}

export default router;
