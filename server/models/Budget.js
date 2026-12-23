import { Schema, model } from 'mongoose';

const budgetSchema = new Schema({
  walletId: { type: Schema.Types.ObjectId, ref: 'Wallet', required: true },
  categoryId: { type: Schema.Types.ObjectId, ref: 'Category', required: true },
  month: { type: String, required: true, match: /^\d{4}-\d{2}$/ },
  // Đơn vị: đồng
  limit: { type: Number, required: true, min: 1, validate: Number.isInteger },
});

// Mỗi danh mục chỉ có một ngân sách trong một tháng
budgetSchema.index({ walletId: 1, month: 1, categoryId: 1 }, { unique: true });

export default model('Budget', budgetSchema);
