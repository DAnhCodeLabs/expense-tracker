import { flushSync } from 'react-dom';

// Các phần tử có viewTransitionName tự trượt tới chỗ mới khi thêm, ẩn, xóa.
// Trình duyệt không hỗ trợ thì đổi ngay
export function withTransition(change) {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!document.startViewTransition || reduced) return change();
  document.startViewTransition(() => flushSync(change));
}
