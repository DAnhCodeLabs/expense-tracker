import mongoose from 'mongoose';
import Transaction from '../models/Transaction.js';

// date là chuỗi YYYY-MM-DD nên so sánh như chữ. Tháng ngắn hơn 31 ngày vẫn đúng
export function filterByMonth(walletId, month) {
  return { walletId, date: { $gte: `${month}-01`, $lte: `${month}-31` } };
}

// Lọc theo tháng, kèm những bộ lọc người dùng đang chọn.
// payer: ai trả, mine là chính userId, partner là người kia
export function filterByQuery({ walletId, month, type, categoryId, payer, q }, userId) {
  const filter = filterByMonth(walletId, month);
  if (type) filter.type = type;
  if (categoryId) filter.categoryId = categoryId;
  // Truy vấn aggregate không tự đổi chuỗi thành ObjectId nên phải đổi ở đây
  const myId = new mongoose.Types.ObjectId(userId);
  if (payer === 'mine') filter.userId = myId;
  if (payer === 'partner') filter.userId = { $ne: myId };
  if (q) filter.note = { $regex: escapeRegex(q), $options: 'i' };
  return filter;
}

// Tổng thu và tổng chi của những khoản khớp với filter
export async function getTotals(filter) {
  const rows = await Transaction.aggregate([
    { $match: filter },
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

// Tổng của từng danh mục trong từng tháng, từ firstMonth tới lastMonth.
// Trả về một hàm để tra: getTotal(categoryId, month), không có khoản nào thì là 0
export async function getCategoryTotals(walletId, firstMonth, lastMonth) {
  const rows = await Transaction.aggregate([
    { $match: { walletId, date: { $gte: `${firstMonth}-01`, $lte: `${lastMonth}-31` } } },
    {
      $group: {
        // 7 ký tự đầu của ngày là tháng: 2026-12-24 thành 2026-12
        _id: { categoryId: '$categoryId', month: { $substrBytes: ['$date', 0, 7] } },
        total: { $sum: '$amount' },
      },
    },
  ]);

  const totals = new Map();
  for (const row of rows) {
    totals.set(`${row._id.categoryId} ${row._id.month}`, row.total);
  }
  return (categoryId, month) => totals.get(`${categoryId} ${month}`) ?? 0;
}

// Để dấu chấm, dấu hỏi... trong từ khóa được hiểu là chữ thường, không phải ký hiệu tìm kiếm
function escapeRegex(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
