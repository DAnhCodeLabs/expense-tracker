import { formatMoney } from './format.js';

// Tình trạng một ngân sách. level: ok, near (từ 80%), over (đã hết hoặc vượt)
export function describeBudget({ available, spent }) {
  const left = available - spent;
  if (left < 0) return { level: 'over', text: `Vượt ${formatMoney(-left)}` };
  if (left === 0) return { level: 'over', text: 'Đã dùng hết' };
  // Làm tròn xuống để 99,6% không hiện thành 100%
  const percent = Math.floor((spent / available) * 100);
  if (percent >= 80) {
    return { level: 'near', text: `Sắp hết: đã dùng ${percent}%, còn ${formatMoney(left)}` };
  }
  return { level: 'ok', text: `Đã dùng ${percent}%, còn ${formatMoney(left)}` };
}

// Đã chi bao nhiêu phần trăm, tối đa 100, để vẽ thanh tiến độ
export function getSpentPercent({ available, spent }) {
  // Tháng trước vượt quá nhiều thì số được tiêu có thể bằng 0 hoặc âm: vẽ thanh đầy
  if (available <= 0) return 100;
  return Math.min(100, (spent / available) * 100);
}

// Phần chuyển từ tháng trước sang, rỗng nếu không có
export function describeCarried(carried) {
  if (carried > 0) return `Cộng ${formatMoney(carried)} dư tháng trước`;
  if (carried < 0) return `Trừ ${formatMoney(-carried)} vượt tháng trước`;
  return '';
}
