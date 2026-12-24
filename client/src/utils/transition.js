import { flushSync } from 'react-dom';

const TIMING = { duration: 300, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' };

// Độ trễ để các phần tử hiện lần lượt. Có giới hạn để danh sách dài không phải chờ lâu
export function stagger(index) {
  return `${Math.min(index, 8) * 30}ms`;
}

// Người dùng đã tắt hiệu ứng chuyển động trong máy
export function isMotionOff() {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

// Đổi danh sách và cho các dòng trượt từ chỗ cũ tới chỗ mới. Cách làm:
// 1. Ghi lại vị trí cũ  2. Đổi danh sách  3. Ghi lại vị trí mới  4. Trượt từ cũ tới mới
// Dòng nào muốn trượt thì đặt thuộc tính data-slide với một mã riêng.
//
// Không dùng View Transitions có sẵn của trình duyệt: nó vẽ các dòng lên trên cả trang,
// nên những dòng đang khuất trong khung cuộn sẽ đè lên menu
export function withTransition(change) {
  if (isMotionOff()) {
    change();
    return;
  }

  const oldPositions = getPositions();
  // flushSync: bắt React vẽ lại ngay, để dòng tiếp theo đo được vị trí mới
  flushSync(change);
  // Lần hiện đầu tiên: danh sách đã có hiệu ứng xuất hiện riêng
  if (oldPositions.size === 0) return;

  finishRunningAnimations(oldPositions);
  const newPositions = getPositions();

  for (const item of getItems()) {
    const oldPosition = oldPositions.get(item.dataset.slide);
    const newPosition = newPositions.get(item.dataset.slide);
    if (oldPosition) slide(item, oldPosition, newPosition);
    else fadeIn(item);
  }
}

function getItems() {
  return document.querySelectorAll('[data-slide]');
}

// Vị trí hiện tại của mọi dòng, tra theo mã trong data-slide
function getPositions() {
  const positions = new Map();
  for (const item of getItems()) {
    positions.set(item.dataset.slide, item.getBoundingClientRect());
  }
  return positions;
}

// Dòng cũ còn đang chạy hiệu ứng trước thì cho xong luôn, để đo đúng chỗ mới
function finishRunningAnimations(oldPositions) {
  for (const item of getItems()) {
    if (!oldPositions.has(item.dataset.slide)) continue;
    for (const animation of item.getAnimations()) animation.finish();
  }
}

function slide(item, oldPosition, newPosition) {
  const x = oldPosition.x - newPosition.x;
  const y = oldPosition.y - newPosition.y;
  if (x === 0 && y === 0) return;
  // Dòng không nhìn thấy thì khỏi trượt, để danh sách dài vẫn nhẹ
  if (!isOnScreen(oldPosition) && !isOnScreen(newPosition)) return;

  const from = `translate(${x}px, ${y}px)`;
  item.animate({ transform: [from, 'none'] }, { ...TIMING, id: 'slide' });
}

// Dòng mới thêm. Đã có hiệu ứng xuất hiện riêng thì thôi
function fadeIn(item) {
  if (item.getAnimations().length > 0) return;
  item.animate({ opacity: [0, 1] }, TIMING);
}

function isOnScreen(position) {
  return position.bottom > 0 && position.top < window.innerHeight;
}
