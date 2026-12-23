// Gọi API của server. Khi có lỗi, ném ra Error với thông báo tiếng Việt để hiện cho người dùng
export async function api(path, { method = 'GET', body } = {}) {
  let res;
  try {
    res = await fetch(`/api${path}`, {
      method,
      headers: body && { 'Content-Type': 'application/json' },
      body: body && JSON.stringify(body),
    });
  } catch {
    throw new Error('Không có kết nối mạng. Hãy kiểm tra rồi thử lại');
  }

  // Phiên đăng nhập hết hạn khi đang dùng: tải lại trang để về màn hình đăng nhập
  if (res.status === 401 && !path.startsWith('/auth/')) window.location.reload();

  // Đăng xuất không trả về gì, nên không phải lúc nào cũng đọc được JSON
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const error = new Error(data?.message ?? 'Máy chủ gặp lỗi. Hãy thử lại sau');
    error.status = res.status;
    throw error;
  }
  return data;
}
