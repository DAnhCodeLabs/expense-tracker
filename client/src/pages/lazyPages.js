import { lazy } from 'react';

const loadTransactions = () => import('./transactions/Transactions.jsx');
const loadBudgets = () => import('./budgets/Budgets.jsx');
const loadCategories = () => import('./categories/Categories.jsx');

// lazy: chỉ tải mã của trang khi cần, để màn hình đầu tiên hiện nhanh hơn
export const Transactions = lazy(loadTransactions);
export const Budgets = lazy(loadBudgets);
export const Categories = lazy(loadCategories);

// Tải trước các trang khi app đang rảnh.
// Không tải được thì bỏ qua: khi mở trang sẽ tải lại và báo lỗi nếu có
export async function preloadPages() {
  try {
    await Promise.all([loadTransactions(), loadBudgets(), loadCategories()]);
  } catch {
    // Bỏ qua
  }
}
