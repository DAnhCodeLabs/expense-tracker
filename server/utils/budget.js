import { nextMonth } from './fields.js';
import Budget from '../models/Budget.js';
import Category from '../models/Category.js';
import Transaction from '../models/Transaction.js';

// Ngân sách của mọi danh mục chi trong một tháng.
// Phần dư, vượt luôn được tính lại từ giao dịch chứ không lưu, nên sửa khoản cũ thì số vẫn đúng
export async function getBudgets(walletId, month) {
  const categories = await Category.find({ walletId, type: 'expense' }).sort({ _id: 1 });
  // Mỗi dòng là một lần đổi hạn mức, xếp từ tháng cũ nhất
  const changes = await Budget.find({ walletId, month: { $lte: month } }).sort({ month: 1 });

  const firstMonth = changes.length > 0 ? changes[0].month : month;
  const months = listMonths(firstMonth, month);
  const spending = await findSpending(walletId, firstMonth, month);

  return categories.map((category) => {
    const categoryChanges = changes.filter((change) => change.categoryId.equals(category._id));
    return calculateBudget(category.id, months, categoryChanges, spending);
  });
}

// Đi lần lượt từng tháng, cộng dồn phần dư hoặc vượt tới tháng cuối cùng
function calculateBudget(categoryId, months, changes, spending) {
  let limit = 0;
  let carried = 0;
  let spent = 0;

  for (const month of months) {
    // Lúc này limit và spent vẫn là của tháng trước: dư thì cộng, vượt thì trừ
    if (limit > 0) carried += limit - spent;

    const change = changes.find((item) => item.month === month);
    if (change) limit = change.limit;
    // Chưa đặt hoặc đã bỏ hạn mức thì không có gì để chuyển sang tháng sau
    if (limit === 0) carried = 0;

    spent = spending.get(spendingKey(categoryId, month)) ?? 0;
  }

  return {
    categoryId,
    limit: limit || null, // null: chưa đặt hạn mức
    carried, // dương là dư, âm là vượt từ tháng trước
    available: limit + carried, // số được tiêu trong tháng
    spent,
  };
}

// Đã chi bao nhiêu cho từng danh mục trong từng tháng
async function findSpending(walletId, firstMonth, lastMonth) {
  const rows = await Transaction.aggregate([
    {
      $match: {
        walletId,
        type: 'expense',
        date: { $gte: `${firstMonth}-01`, $lte: `${lastMonth}-31` },
      },
    },
    {
      $group: {
        // 7 ký tự đầu của ngày là tháng: 2026-12-24 thành 2026-12
        _id: { categoryId: '$categoryId', month: { $substrBytes: ['$date', 0, 7] } },
        total: { $sum: '$amount' },
      },
    },
  ]);

  const spending = new Map();
  for (const row of rows) {
    spending.set(spendingKey(row._id.categoryId, row._id.month), row.total);
  }
  return spending;
}

function spendingKey(categoryId, month) {
  return `${categoryId} ${month}`;
}

// Các tháng từ first tới last, tính cả hai đầu
function listMonths(first, last) {
  const months = [];
  for (let month = first; month <= last; month = nextMonth(month)) {
    months.push(month);
  }
  return months;
}
