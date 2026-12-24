import { Schema, model } from 'mongoose';

// Hạn mức áp dụng từ tháng này cho tới lần đổi tiếp theo, không phải mỗi tháng một dòng
const budgetSchema = new Schema({
  walletId: { type: Schema.Types.ObjectId, ref: 'Wallet', required: true },
  categoryId: { type: Schema.Types.ObjectId, ref: 'Category', required: true },
  month: { type: String, required: true, match: /^\d{4}-\d{2}$/ },
  // Đơn vị: đồng. 0 là bỏ hạn mức từ tháng này
  limit: { type: Number, required: true, min: 0, validate: Number.isInteger },
});

// Mỗi danh mục chỉ đổi hạn mức một lần trong một tháng
budgetSchema.index({ walletId: 1, month: 1, categoryId: 1 }, { unique: true });

export default model('Budget', budgetSchema);
