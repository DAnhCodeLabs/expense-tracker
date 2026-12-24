export function formatMoney(amount) {
  return `${amount.toLocaleString('vi-VN')}đ`;
}

// Có dấu + hoặc - ở trước, dùng khi hiện chung khoản thu và khoản chi
export function formatSigned(amount) {
  return `${amount > 0 ? '+' : ''}${formatMoney(amount)}`;
}

// Số tiền viết tắt cho chỗ hẹp: 5000000 thành "5 tr"
export function formatShortMoney(amount) {
  if (amount >= 1_000_000_000) return `${(amount / 1_000_000_000).toLocaleString('vi-VN')} tỷ`;
  if (amount >= 1_000_000) return `${(amount / 1_000_000).toLocaleString('vi-VN')} tr`;
  if (amount >= 1000) return `${(amount / 1000).toLocaleString('vi-VN')}k`;
  return formatMoney(amount);
}
