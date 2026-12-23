import { Schema, model } from 'mongoose';

// Một lần gửi tiền cho người kia trong ví đôi
const settlementSchema = new Schema({
  walletId: { type: Schema.Types.ObjectId, ref: 'Wallet', required: true, index: true },
  // Người gửi tiền
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  // Đơn vị: đồng
  amount: { type: Number, required: true, min: 1, validate: Number.isInteger },
  date: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
});

export default model('Settlement', settlementSchema);
