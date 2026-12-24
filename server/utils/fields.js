import mongoose from 'mongoose';
import { z } from 'zod';

// Các trường dữ liệu dùng chung cho nhiều API
export const id = z
  .string('Thiếu mã')
  .regex(/^[0-9a-f]{24}$/i, 'Mã không hợp lệ')
  .transform((value) => new mongoose.Types.ObjectId(value));

export const month = z
  .string('Hãy chọn tháng')
  .regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Tháng không hợp lệ');

export const amount = z
  .int('Số tiền phải là số nguyên')
  .min(1, 'Số tiền phải lớn hơn 0')
  .max(999_999_999_999, 'Số tiền quá lớn');

// Số tiền ban đầu của ví: giống amount nhưng cho phép 0đ
export const openingBalance = z
  .int('Số tiền phải là số nguyên')
  .min(0, 'Số tiền không được âm')
  .max(999_999_999_999, 'Số tiền quá lớn');

// Ngày của giao dịch hoặc lần gửi tiền
export const date = z.iso
  .date('Ngày không hợp lệ')
  .refine((value) => value <= latestDate(), 'Không ghi cho ngày tương lai');

// Hôm nay theo múi giờ sớm nhất thế giới (UTC+14), để không chặn nhầm người ở nước khác
export function latestDate() {
  return new Date(Date.now() + 14 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

// Tháng liền sau, ví dụ 2026-12 thành 2027-01
export function nextMonth(value) {
  const [year, monthNumber] = value.split('-').map(Number);
  return monthNumber === 12
    ? `${String(year + 1).padStart(4, '0')}-01`
    : `${value.slice(0, 4)}-${String(monthNumber + 1).padStart(2, '0')}`;
}

// Tháng liền trước, ví dụ 2027-01 thành 2026-12
export function previousMonth(value) {
  const [year, monthNumber] = value.split('-').map(Number);
  return monthNumber === 1
    ? `${String(year - 1).padStart(4, '0')}-12`
    : `${value.slice(0, 4)}-${String(monthNumber - 1).padStart(2, '0')}`;
}

// Các tháng từ first tới last, tính cả hai đầu
export function listMonths(first, last) {
  const months = [];
  for (let month = first; month <= last; month = nextMonth(month)) {
    months.push(month);
  }
  return months;
}
