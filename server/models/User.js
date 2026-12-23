import { Schema, model } from 'mongoose';

const userSchema = new Schema({
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, unique: true, trim: true, lowercase: true },
  // select: false để truy vấn thông thường không bao giờ trả về mật khẩu
  passwordHash: { type: String, required: true, select: false },
});

export default model('User', userSchema);
