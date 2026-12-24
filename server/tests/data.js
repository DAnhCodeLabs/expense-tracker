import { randomUUID } from 'node:crypto';
import mongoose from 'mongoose';
import Budget from '../models/Budget.js';
import Category from '../models/Category.js';
import Session from '../models/Session.js';
import Settlement from '../models/Settlement.js';
import Transaction from '../models/Transaction.js';
import User from '../models/User.js';
import Wallet from '../models/Wallet.js';
import { createSession } from '../middlewares/auth.js';
import { createPersonalWallet } from '../utils/wallet.js';

export const MODELS = [Budget, Category, Session, Settlement, Transaction, User, Wallet];

// Các file test chạy cùng lúc trên một database, nên mỗi file phải nhớ mình đã tạo gì để
// chỉ xóa đúng những thứ đó. Mỗi file có một tên miền email ngẫu nhiên để không trùng nhau
export function createTestData() {
  const domain = `${randomUUID()}.test`;
  const ids = [];

  return {
    email: (name) => `${name}@${domain}`,

    // Mã dùng làm walletId, userId... trong test, được dọn ở cuối
    newId() {
      const id = new mongoose.Types.ObjectId();
      ids.push(id);
      return id;
    },

    // Người dùng có ví cá nhân và token, không đi qua API đăng ký vì API đó giới hạn số lần
    async createUser(name) {
      const user = await User.create({ name, email: `${name}@${domain}`, passwordHash: 'x' });
      ids.push(user._id);
      const wallet = await createPersonalWallet(user._id);
      return { user, wallet, token: await createSession(user._id) };
    },

    async clean() {
      const users = await User.find({ email: { $regex: `@${domain}$` } });
      const userIds = [...ids, ...users.map((user) => user._id)];
      const wallets = await Wallet.find({ members: { $in: userIds } });
      const walletIds = [...ids, ...wallets.map((wallet) => wallet._id)];

      for (const model of [Budget, Category, Settlement, Transaction]) {
        await model.deleteMany({ walletId: { $in: walletIds } });
      }
      await Wallet.deleteMany({ _id: { $in: walletIds } });
      await Session.deleteMany({ userId: { $in: userIds } });
      await User.deleteMany({ _id: { $in: userIds } });
    },
  };
}
