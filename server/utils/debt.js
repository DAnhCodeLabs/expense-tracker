import Settlement from '../models/Settlement.js';
import Transaction from '../models/Transaction.js';

// Tổng tiền của mình và của người kia trong những dòng khớp với filter.
// model là Transaction (đã trả) hoặc Settlement (đã gửi)
export async function getShares(model, filter, userId) {
  const rows = await model.aggregate([
    { $match: filter },
    { $group: { _id: '$userId', total: { $sum: '$amount' } } },
  ]);

  const shares = { mine: 0, partner: 0 };
  for (const row of rows) {
    if (row._id.equals(userId)) shares.mine += row.total;
    else shares.partner += row.total;
  }
  return shares;
}

// Ai cần gửi ai. balance dương: người kia cần gửi mình, âm: mình cần gửi.
// Tính trên toàn bộ lịch sử của ví, không theo từng tháng
export async function getDebt(walletId, userId) {
  const [paid, sent] = await Promise.all([
    getShares(Transaction, { walletId }, userId),
    getShares(Settlement, { walletId }, userId),
  ]);
  // Chia đôi bị lẻ thì bỏ phần lẻ
  const half = Math.trunc((paid.mine - paid.partner) / 2);
  return { balance: half + sent.mine - sent.partner, paid, sent };
}
