import { Router } from 'express';
import { z } from 'zod';
import { limitAttempts } from '../middlewares/limitAttempts.js';
import Wallet from '../models/Wallet.js';
import { CODE_LENGTH, getPartner, joinCouple, leaveCouple, startCouple } from '../utils/coupleWallet.js';
import { openingBalance } from '../utils/fields.js';
import { findMyWallet } from '../utils/wallet.js';

const updateSchema = z.object({ openingBalance });
const joinSchema = z.object({
  code: z
    .string('Hãy nhập mã mời')
    .trim()
    .toUpperCase()
    .length(CODE_LENGTH, `Mã mời gồm ${CODE_LENGTH} ký tự`),
});

const NOT_FOUND = { message: 'Không tìm thấy ví' };
const HAS_COUPLE = { message: 'Bạn đang có ví đôi. Hãy rời ví đó trước' };

// Chống dò mã mời. Nhập đúng thì không tính lượt
const joinLimiter = limitAttempts({ skipSuccessfulRequests: true });

const router = Router();

router.get('/', async (req, res) => {
  const wallets = await Wallet.find({ members: req.userId });
  res.json(await Promise.all(wallets.map((wallet) => toJson(wallet, req.userId))));
});

// Đặt số tiền ban đầu của ví cá nhân
router.put('/:id', async (req, res) => {
  const changes = updateSchema.parse(req.body);
  const wallet = await findMyWallet(req.params.id, req.userId);
  if (!wallet) return res.status(404).json(NOT_FOUND);
  if (wallet.type !== 'personal') {
    return res.status(400).json({ message: 'Chỉ ví cá nhân có số tiền ban đầu' });
  }

  wallet.set(changes);
  await wallet.save();
  res.status(204).end();
});

// Tạo ví đôi và mã mời
router.post('/', async (req, res) => {
  if (await hasCouple(req.userId)) return res.status(409).json(HAS_COUPLE);
  const wallet = await startCouple(req.userId);
  res.status(201).json(await toJson(wallet, req.userId));
});

router.post('/join', joinLimiter, async (req, res) => {
  const { code } = joinSchema.parse(req.body);
  if (await hasCouple(req.userId)) return res.status(409).json(HAS_COUPLE);

  const wallet = await joinCouple(req.userId, code);
  if (!wallet) return res.status(404).json({ message: 'Mã không đúng hoặc đã được dùng' });
  res.json(await toJson(wallet, req.userId));
});

router.post('/:id/leave', async (req, res) => {
  const wallet = await findMyWallet(req.params.id, req.userId);
  if (!wallet) return res.status(404).json(NOT_FOUND);
  if (wallet.type !== 'couple') return res.status(400).json({ message: 'Chỉ rời được ví đôi' });

  await leaveCouple(wallet._id, req.userId);
  res.status(204).end();
});

function hasCouple(userId) {
  return Wallet.exists({ members: userId, type: 'couple' });
}

async function toJson(wallet, userId) {
  const { id, type, inviteCode } = wallet;
  if (type === 'personal') return { id, type };
  return { id, type, inviteCode, partner: await getPartner(wallet, userId) };
}

export default router;
