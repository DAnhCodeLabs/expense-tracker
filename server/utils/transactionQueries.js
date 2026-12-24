import Transaction from '../models/Transaction.js';

// date là chuỗi YYYY-MM-DD nên so sánh như chữ. Tháng ngắn hơn 31 ngày vẫn đúng
export function filterByMonth(walletId, month) {
  return { walletId, date: { $gte: `${month}-01`, $lte: `${month}-31` } };
}

// Lọc theo tháng, kèm những bộ lọc người dùng đang chọn
export function filterByQuery({ walletId, month, type, categoryId, q }) {
  const filter = filterByMonth(walletId, month);
  if (type) filter.type = type;
  if (categoryId) filter.categoryId = categoryId;
  if (q) filter.note = { $regex: escapeRegex(q), $options: 'i' };
  return filter;
}

// Tổng thu và tổng chi của cả tháng, không phụ thuộc bộ lọc
export async function getMonthTotals(walletId, month) {
  const rows = await Transaction.aggregate([
    { $match: filterByMonth(walletId, month) },
    { $group: { _id: '$type', total: { $sum: '$amount' } } },
  ]);

  const totals = { income: 0, expense: 0 };
  for (const row of rows) totals[row._id] = row.total;
  return totals;
}

// Số khoản tìm được và tổng từng ngày. Tính trên mọi khoản, không chỉ của trang đang xem
export async function getDayTotals(filter) {
  const rows = await Transaction.aggregate([
    { $match: filter },
    {
      $group: {
        _id: { date: '$date', type: '$type' },
        count: { $sum: 1 },
        total: { $sum: '$amount' },
      },
    },
  ]);

  let count = 0;
  const dayTotals = {};
  for (const row of rows) {
    const { date, type } = row._id;
    const change = type === 'income' ? row.total : -row.total;
    dayTotals[date] = (dayTotals[date] ?? 0) + change;
    count += row.count;
  }
  return { count, dayTotals };
}

// Để dấu chấm, dấu hỏi... trong từ khóa được hiểu là chữ thường, không phải ký hiệu tìm kiếm
function escapeRegex(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
