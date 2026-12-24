import { nextMonth } from './fields.js';
import Budget from '../models/Budget.js';
import Category from '../models/Category.js';
import Transaction from '../models/Transaction.js';

// Ngân sách của mọi danh mục chi trong một tháng.
// limit: hạn mức, null là chưa đặt. carried: phần dư (dương) hoặc vượt (âm) từ tháng trước.
// available = limit + carried: số được tiêu. Tất cả tính lại từ giao dịch, không lưu
export async function getBudgets(walletId, month) {
  const [categories, budgets] = await Promise.all([
    Category.find({ walletId, type: 'expense' }).sort({ _id: 1 }),
    Budget.find({ walletId, month: { $lte: month } }).sort({ month: 1 }),
  ]);

  const firstMonth = budgets[0]?.month ?? month;
  const totals = await Transaction.aggregate([
    {
      $match: {
        walletId,
        type: 'expense',
        date: { $gte: `${firstMonth}-01`, $lte: `${month}-31` },
      },
    },
    {
      $group: {
        _id: { categoryId: '$categoryId', month: { $substrBytes: ['$date', 0, 7] } },
        total: { $sum: '$amount' },
      },
    },
  ]);
  const spentIn = new Map(totals.map(({ _id, total }) => [`${_id.categoryId} ${_id.month}`, total]));

  return categories.map(({ id }) => {
    const limits = new Map(
      budgets.filter((item) => item.categoryId.equals(id)).map((item) => [item.month, item.limit]),
    );
    const spent = (at) => spentIn.get(`${id} ${at}`) ?? 0;

    let limit = 0;
    let carried = 0;
    for (let at = firstMonth; ; at = nextMonth(at)) {
      limit = limits.get(at) ?? limit;
      // Chưa đặt hoặc đã bỏ hạn mức thì không có gì để chuyển sang tháng sau
      if (!limit) carried = 0;
      if (at === month) break;
      if (limit) carried += limit - spent(at);
    }
    return {
      categoryId: id,
      limit: limit || null,
      carried,
      available: limit + carried,
      spent: spent(month),
    };
  });
}
