import { lazy } from 'react';

// Chỉ tải mã của trang khi cần, để màn hình đầu tiên hiện nhanh hơn
const load = {
  budgets: () => import('./budgets/Budgets.jsx'),
  categories: () => import('./categories/Categories.jsx'),
  transactions: () => import('./transactions/Transactions.jsx'),
};

export const Budgets = lazy(load.budgets);
export const Categories = lazy(load.categories);
export const Transactions = lazy(load.transactions);

// Tải trước không được thì thôi: khi mở trang sẽ tải lại và báo lỗi nếu có
export function preloadPages() {
  for (const page of Object.values(load)) page().catch(() => {});
}
