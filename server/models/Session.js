import { Schema, model } from 'mongoose';

// Một lần đăng nhập trên một thiết bị. Xóa đi thì thiết bị đó phải đăng nhập lại
const sessionSchema = new Schema({
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  expiresAt: { type: Date, required: true },
});

// MongoDB tự xóa phiên khi tới giờ hết hạn
sessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export default model('Session', sessionSchema);
