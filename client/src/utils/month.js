import dayjs from 'dayjs';

// Đọc tháng trên địa chỉ trang, dạng 2026-12.
// Địa chỉ có thể bị sửa tay: tháng sai hoặc ở tương lai thì lấy tháng này
export function readMonth(text) {
  const thisMonth = dayjs().startOf('month');
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(text)) return thisMonth;
  const month = dayjs(`${text}-01`);
  return month.isAfter(thisMonth) ? thisMonth : month;
}
