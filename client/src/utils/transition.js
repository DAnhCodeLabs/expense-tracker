import { flushSync } from 'react-dom';

const TIMING = { duration: 300, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' };

// Độ trễ để các phần tử hiện lần lượt. Có giới hạn để danh sách dài không phải chờ lâu
export const stagger = (index) => `${Math.min(index, 8) * 30}ms`;

const slideItems = () => document.querySelectorAll('[data-slide]');

const isOnScreen = (box) => box.bottom > 0 && box.top < window.innerHeight;

// Các phần tử có data-slide (một mã riêng cho mỗi phần tử) tự trượt tới chỗ mới khi thêm, ẩn, xóa.
// Không dùng View Transitions của trình duyệt: nó vẽ từng phần tử lên trên cả trang trong lúc chạy,
// nên những dòng đang khuất trong khung cuộn sẽ đè lên menu
export function withTransition(change) {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return change();

  const before = new Map();
  for (const item of slideItems()) before.set(item.dataset.slide, item.getBoundingClientRect());
  flushSync(change);
  // Lần hiện đầu tiên: danh sách đã có hiệu ứng xuất hiện riêng
  if (before.size === 0) return;

  const items = [...slideItems()];
  // Dừng hiệu ứng cũ của phần tử đã có từ trước, để đo đúng chỗ mới và không bị mờ đi khi trượt
  for (const item of items) {
    if (before.has(item.dataset.slide)) for (const animation of item.getAnimations()) animation.finish();
  }
  // Đo hết rồi mới chạy, để trình duyệt không phải tính lại bố cục sau từng phần tử
  const after = items.map((item) => item.getBoundingClientRect());
  items.forEach((item, index) => {
    const from = before.get(item.dataset.slide);
    if (!from) {
      // Phần tử mới, chưa có hiệu ứng xuất hiện riêng thì hiện dần
      if (item.getAnimations().length === 0) item.animate({ opacity: [0, 1] }, TIMING);
      return;
    }
    const x = from.x - after[index].x;
    const y = from.y - after[index].y;
    // Bỏ qua dòng ở ngoài màn hình cả trước lẫn sau, để danh sách dài vẫn nhẹ
    if ((x || y) && (isOnScreen(from) || isOnScreen(after[index]))) {
      item.animate({ transform: [`translate(${x}px, ${y}px)`, 'none'] }, { ...TIMING, id: 'slide' });
    }
  });
}
