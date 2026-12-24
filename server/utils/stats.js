import Category from '../models/Category.js';
import { listMonths, previousMonth } from './fields.js';
import { getCategoryTotals, getTotals } from './transactionQueries.js';

const MONTH_COUNT = 6;

// Số dư hiện có và thu chi 6 tháng gần nhất. today: YYYY-MM-DD
export async function getStats(wallet, today) {
  const walletId = wallet._id;
  const currentMonth = today.slice(0, 7);

  // Lấy dư một tháng, để tháng đầu tiên trong 6 tháng cũng có tháng trước mà so
  let firstMonth = currentMonth;
  for (let i = 0; i < MONTH_COUNT; i++) firstMonth = previousMonth(firstMonth);

  const [allTime, samePeriod, getTotal, categories] = await Promise.all([
    getTotals({ walletId }),
    getTotals(filterSamePeriod(walletId, today)),
    getCategoryTotals(walletId, firstMonth, currentMonth),
    Category.find({ walletId }),
  ]);

  const months = listMonths(firstMonth, currentMonth).map((month) =>
    summarizeMonth(month, categories, getTotal),
  );
  // Mỗi tháng kèm số của tháng trước để so sánh
  for (let i = 1; i < months.length; i++) {
    const { income, expense } = months[i - 1];
    months[i].previous = { income, expense };
  }
  // Tháng này chưa hết nên chỉ so với cùng số ngày của tháng trước
  months.at(-1).previous = samePeriod;

  return {
    openingBalance: wallet.openingBalance,
    balance: wallet.openingBalance + allTime.income - allTime.expense,
    months: months.slice(1),
  };
}

// Tổng thu, chi của một tháng và các danh mục đã chi, nhiều nhất ở trên
function summarizeMonth(month, categories, getTotal) {
  let income = 0;
  let expense = 0;
  const spending = [];

  for (const { id, name, icon, type } of categories) {
    const total = getTotal(id, month);
    if (total === 0) continue;
    if (type === 'income') {
      income += total;
    } else {
      expense += total;
      spending.push({ id, name, icon, total });
    }
  }

  spending.sort((a, b) => b.total - a.total);
  return { month, income, expense, categories: spending };
}

// Hôm nay 24/12 thì lấy từ 1/11 tới 24/11
function filterSamePeriod(walletId, today) {
  const month = previousMonth(today.slice(0, 7));
  const day = today.slice(8);
  return { walletId, date: { $gte: `${month}-01`, $lte: `${month}-${day}` } };
}
