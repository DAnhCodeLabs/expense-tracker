import { Router } from 'express';
import { z } from 'zod';
import Settlement from '../models/Settlement.js';
import { getDebt } from '../utils/debt.js';
import { amount, date, id } from '../utils/fields.js';
import { findMyWallet, findMyWalletToEdit } from '../utils/wallet.js';

const listSchema = z.object({ walletId: id });
const saveSchema = z.object({ walletId: id, amount, date });

const NO_WALLET = { message: 'Không tìm thấy ví đôi' };
const NOT_FOUND = { message: 'Không tìm thấy lần gửi tiền này' };

const router = Router();

// Ai cần gửi ai bao nhiêu, và lịch sử gửi tiền
router.get('/', async (req, res) => {
  const { walletId } = listSchema.parse(req.query);
  const wallet = await findMyWallet(walletId, req.userId);
  if (wallet?.type !== 'couple') return res.status(404).json(NO_WALLET);

  const [debt, items] = await Promise.all([
    getDebt(walletId, req.userId),
    Settlement.find({ walletId }).sort({ date: -1, _id: -1 }),
  ]);
  res.json({ ...debt, items: items.map((item) => toJson(item, req.userId)) });
});

// Ghi nhận mình đã gửi tiền. Không ghi quá số đang nợ
router.post('/', async (req, res) => {
  const values = saveSchema.parse(req.body);
  const { walletId } = values;
  const wallet = await findMyWalletToEdit(walletId, req.userId);
  if (wallet?.type !== 'couple') return res.status(404).json(NO_WALLET);

  const { balance } = await getDebt(walletId, req.userId);
  if (values.amount > -balance) return res.status(409).json(tooMuch(balance));

  const settlement = await Settlement.create({ ...values, userId: req.userId });
  // Hai lần ghi tới cùng lúc đều qua được bước kiểm tra trên: tính lại, nếu quá thì bỏ lần này
  if ((await getDebt(walletId, req.userId)).balance > 0) {
    await Settlement.deleteOne({ _id: settlement._id });
    return res.status(409).json(tooMuch(balance));
  }
  res.status(201).json(toJson(settlement, req.userId));
});

router.delete('/:id', async (req, res) => {
  const settlement = await Settlement.findById(req.params.id);
  if (!settlement || !(await findMyWalletToEdit(settlement.walletId, req.userId))) {
    return res.status(404).json(NOT_FOUND);
  }
  if (!settlement.userId.equals(req.userId)) {
    return res.status(403).json({ message: 'Chỉ người ghi mới xóa được' });
  }
  await Settlement.deleteOne({ _id: settlement._id });
  res.status(204).end();
});

function tooMuch(balance) {
  if (balance >= 0) return { message: 'Bạn không cần gửi tiền' };
  return { message: `Bạn chỉ cần gửi ${(-balance).toLocaleString('vi-VN')}đ` };
}

function toJson({ id, userId, amount, date }, myId) {
  return { id, amount, date, isMine: userId.equals(myId) };
}

export default router;
