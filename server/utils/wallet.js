import Category from '../models/Category.js';
import Wallet from '../models/Wallet.js';

// Danh mục có sẵn khi tạo ví: tên và biểu tượng
const EXPENSE_CATEGORIES = [
  ['Ăn uống', 'coffee'],
  ['Đi lại', 'car'],
  ['Nhà ở', 'home'],
  ['Học tập', 'book'],
  ['Giải trí', 'play'],
  ['Sức khỏe', 'medicine'],
  ['Khác', 'other'],
];
const INCOME_CATEGORIES = [
  ['Lương', 'money'],
  ['Trợ cấp', 'gift'],
  ['Thu khác', 'wallet'],
];

export async function createPersonalWallet(userId) {
  const wallet = await Wallet.create({ type: 'personal', members: [userId] });
  try {
    await Category.insertMany([
      ...EXPENSE_CATEGORIES.map(([name, icon]) => ({ walletId: wallet._id, name, icon, type: 'expense' })),
      ...INCOME_CATEGORIES.map(([name, icon]) => ({ walletId: wallet._id, name, icon, type: 'income' })),
    ]);
  } catch (err) {
    // Không để lại ví thiếu danh mục
    await Category.deleteMany({ walletId: wallet._id });
    await Wallet.deleteOne({ _id: wallet._id });
    throw err;
  }
  return wallet;
}

// Trả về ví nếu người dùng là thành viên, ngược lại là null.
// Mọi API đụng tới dữ liệu trong ví đều phải gọi hàm này trước
export function findMyWallet(walletId, userId) {
  return Wallet.findOne({ _id: walletId, members: userId });
}

// Trả về danh mục nếu nó nằm trong ví của người dùng, ngược lại là null
export async function findMyCategory(id, userId) {
  const category = await Category.findById(id);
  if (!category || !(await findMyWallet(category.walletId, userId))) return null;
  return category;
}
