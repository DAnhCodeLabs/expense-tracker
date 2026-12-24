import { Router } from 'express';
import { z } from 'zod';
import Wallet from '../models/Wallet.js';
import { openingBalance } from '../utils/fields.js';
import { findMyWallet } from '../utils/wallet.js';

const updateSchema = z.object({ openingBalance });

const router = Router();

router.get('/', async (req, res) => {
  const wallets = await Wallet.find({ members: req.userId });
  res.json(wallets.map((wallet) => ({ id: wallet.id, type: wallet.type })));
});

// Đặt số tiền ban đầu của ví cá nhân
router.put('/:id', async (req, res) => {
  const changes = updateSchema.parse(req.body);
  const wallet = await findMyWallet(req.params.id, req.userId);
  if (!wallet) return res.status(404).json({ message: 'Không tìm thấy ví' });
  if (wallet.type !== 'personal') {
    return res.status(400).json({ message: 'Chỉ ví cá nhân có số tiền ban đầu' });
  }

  wallet.set(changes);
  await wallet.save();
  res.status(204).end();
});

export default router;
