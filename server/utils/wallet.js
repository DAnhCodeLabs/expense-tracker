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

export function createPersonalWallet(userId) {
  return createWallet({ type: 'personal', members: [userId] }, INCOME_CATEGORIES);
}

// Ví đôi chỉ ghi khoản chi nên không có danh mục thu
export function createCoupleWallet(userId, inviteCode) {
  return createWallet({ type: 'couple', members: [userId], inviteCode }, []);
}

async function createWallet(values, incomeCategories) {
  const wallet = await Wallet.create(values);
  try {
    await Category.insertMany([
      ...EXPENSE_CATEGORIES.map(([name, icon]) => ({ walletId: wallet._id, name, icon, type: 'expense' })),
      ...incomeCategories.map(([name, icon]) => ({ walletId: wallet._id, name, icon, type: 'income' })),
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

// Ví đôi thiếu một người thì chỉ xem lại được. app.js đổi lỗi này thành mã 403
export class ReadOnlyWalletError extends Error {}

// Giống findMyWallet, dùng trước khi ghi, sửa, xóa dữ liệu trong ví
export async function findMyWalletToEdit(walletId, userId) {
  const wallet = await findMyWallet(walletId, userId);
  if (wallet?.type === 'couple' && wallet.members.length < 2) {
    throw new ReadOnlyWalletError('Ví đôi cần đủ hai người mới ghi được');
  }
  return wallet;
}

// Trả về danh mục nếu nó nằm trong ví của người dùng, ngược lại là null. Dùng trước khi ghi, sửa, xóa
export async function findMyCategory(id, userId) {
  const category = await Category.findById(id);
  if (!category || !(await findMyWalletToEdit(category.walletId, userId))) return null;
  return category;
}
