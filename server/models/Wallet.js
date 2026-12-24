import { Schema, model } from 'mongoose';

const walletSchema = new Schema({
  type: { type: String, enum: ['personal', 'couple'], required: true },
  members: [{ type: Schema.Types.ObjectId, ref: 'User' }],
  // Số tiền có trước khi ghi khoản đầu tiên, đơn vị: đồng. Chỉ dùng cho ví cá nhân
  openingBalance: { type: Number, default: 0, min: 0, validate: Number.isInteger },
  // Chỉ có khi ví đôi đang chờ người kia, xóa đi ngay khi họ vào
  inviteCode: { type: String, unique: true, sparse: true },
  // Người đã rời ví đôi, để người ở lại vẫn thấy tên trong lịch sử
  leftMember: { type: Schema.Types.ObjectId, ref: 'User' },
});

// Mỗi người chỉ có một ví cá nhân và một ví đôi
walletSchema.index({ members: 1, type: 1 }, { unique: true });

export default model('Wallet', walletSchema);
