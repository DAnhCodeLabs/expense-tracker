import { Schema, model } from 'mongoose';

const categorySchema = new Schema({
  walletId: { type: Schema.Types.ObjectId, ref: 'Wallet', required: true },
  name: { type: String, required: true, trim: true },
  type: { type: String, enum: ['income', 'expense'], required: true },
  // Tên biểu tượng, giao diện tự đổi sang hình
  icon: { type: String, required: true },
  // Danh mục đã có giao dịch thì chỉ ẩn, không xóa, để báo cáo cũ vẫn đúng
  hidden: { type: Boolean, default: false },
});

// So sánh tên kiểu tiếng Việt: "ăn uống" trùng "Ăn uống", nhưng "Bàn" khác "Bán"
export const VIETNAMESE = { locale: 'vi', strength: 2 };

// Một ví không có hai danh mục trùng tên trong cùng một loại
categorySchema.index({ walletId: 1, type: 1, name: 1 }, { unique: true, collation: VIETNAMESE });

export default model('Category', categorySchema);
