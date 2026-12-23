import { Schema, model } from 'mongoose';

const transactionSchema = new Schema({
  walletId: { type: Schema.Types.ObjectId, ref: 'Wallet', required: true },
  // Người ghi. Trong ví đôi, đây cũng là người đã trả tiền
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  categoryId: { type: Schema.Types.ObjectId, ref: 'Category', required: true },
  // Chép từ danh mục sang để lọc và tính tổng mà không phải tra bảng danh mục
  type: { type: String, enum: ['income', 'expense'], required: true },
  // Đơn vị: đồng
  amount: { type: Number, required: true, min: 1, validate: Number.isInteger },
  // Lưu dạng chuỗi YYYY-MM-DD để không bị lệch ngày do múi giờ
  date: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
  note: { type: String, trim: true, maxlength: 200 },
});

// Giúp lấy giao dịch của một ví theo tháng nhanh hơn
transactionSchema.index({ walletId: 1, date: -1 });

export default model('Transaction', transactionSchema);
