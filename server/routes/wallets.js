import { Router } from 'express';
import Wallet from '../models/Wallet.js';

const router = Router();

router.get('/', async (req, res) => {
  const wallets = await Wallet.find({ members: req.userId });
  res.json(wallets.map((wallet) => ({ id: wallet.id, type: wallet.type })));
});

export default router;
