import { formatMoney } from '../format.js';

// Tình trạng một ngân sách. level: ok, near (từ 80%), over (đã hết hoặc vượt)
export function describeBudget({ available, spent }) {
  const left = available - spent;
  if (left < 0) return { level: 'over', text: `Vượt ${formatMoney(-left)}` };
  if (left === 0) return { level: 'over', text: 'Đã dùng hết' };
  // Làm tròn xuống để 99,6% không hiện thành 100%
  const percent = Math.floor((spent / available) * 100);
  return {
    level: percent >= 80 ? 'near' : 'ok',
    text: `${percent >= 80 ? 'Sắp hết: đã' : 'Đã'} dùng ${percent}%, còn ${formatMoney(left)}`,
  };
}

// Phần chuyển từ tháng trước sang, rỗng nếu không có
export function describeCarried(carried) {
  if (carried > 0) return `Cộng ${formatMoney(carried)} dư tháng trước`;
  if (carried < 0) return `Trừ ${formatMoney(-carried)} vượt tháng trước`;
  return '';
}
