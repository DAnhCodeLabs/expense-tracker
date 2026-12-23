export function formatMoney(amount) {
  return `${amount.toLocaleString('vi-VN')}đ`;
}

// Có dấu + hoặc - ở trước, dùng khi hiện chung khoản thu và khoản chi
export function formatSigned(amount) {
  return `${amount > 0 ? '+' : ''}${formatMoney(amount)}`;
}
