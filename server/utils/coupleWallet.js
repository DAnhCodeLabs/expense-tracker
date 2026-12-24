import { randomInt } from 'node:crypto';
import Budget from '../models/Budget.js';
import Category from '../models/Category.js';
import Settlement from '../models/Settlement.js';
import Transaction from '../models/Transaction.js';
import User from '../models/User.js';
import Wallet from '../models/Wallet.js';
import { createCoupleWallet } from './wallet.js';

export const CODE_LENGTH = 6;
// Bỏ những ký tự dễ nhìn nhầm: 0 và O, 1 và I và L
const CODE_LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

function createCode() {
  let code = '';
  for (let i = 0; i < CODE_LENGTH; i++) code += CODE_LETTERS[randomInt(CODE_LETTERS.length)];
  return code;
}

// Tạo ví đôi đang chờ người kia. Mã trùng với ví khác, rất hiếm, thì thử mã mới
export async function startCouple(userId) {
  for (;;) {
    try {
      return await createCoupleWallet(userId, createCode());
    } catch (err) {
      if (!err.keyPattern?.inviteCode) throw err;
    }
  }
}

// Vào ví bằng mã mời. Trả về null nếu mã sai hoặc đã dùng.
// Tìm và sửa trong một lệnh, nên hai người cùng nhập một mã thì chỉ một người vào được
export function joinCouple(userId, inviteCode) {
  return Wallet.findOneAndUpdate(
    { inviteCode, members: { $size: 1, $ne: userId } },
    { $push: { members: userId }, $unset: { inviteCode: '' } },
    { returnDocument: 'after' },
  );
}

export async function leaveCouple(walletId, userId) {
  if (await removeIfAlone(walletId, userId)) return;

  // Còn người kia: chỉ rút tên mình ra, họ vẫn xem lại được lịch sử
  const { matchedCount } = await Wallet.updateOne(
    { _id: walletId, members: { $all: [userId], $size: 2 } },
    { $pull: { members: userId }, $set: { leftMember: userId } },
  );
  // Người kia vừa rời đúng lúc này, nên giờ mình là người cuối cùng
  if (matchedCount === 0) await removeIfAlone(walletId, userId);
}

// Mình là người duy nhất trong ví: xóa ví cùng mọi dữ liệu
async function removeIfAlone(walletId, userId) {
  const wallet = await Wallet.findOneAndDelete({ _id: walletId, members: [userId] });
  if (!wallet) return false;
  for (const model of [Transaction, Budget, Settlement, Category]) {
    await model.deleteMany({ walletId });
  }
  return true;
}

// Người kia trong ví: { name, hasLeft }. Đang chờ thì chưa có ai, trả về null
export async function getPartner(wallet, userId) {
  const partnerId = wallet.members.find((id) => !id.equals(userId));
  const partner = await User.findById(partnerId ?? wallet.leftMember);
  return partner && { name: partner.name, hasLeft: !partnerId };
}
