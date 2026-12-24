// Gọi API của server. Khi có lỗi, ném ra Error với thông báo tiếng Việt để hiện cho người dùng
async function request(path, { method = 'GET', body } = {}) {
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
  if (res.ok) return res;

  // Phiên đăng nhập hết hạn khi đang dùng: tải lại trang để về màn hình đăng nhập
  if (res.status === 401 && !path.startsWith('/auth/')) window.location.reload();

  const data = await res.json().catch(() => null);
  const error = new Error(data?.message ?? 'Máy chủ gặp lỗi. Hãy thử lại sau');
  error.status = res.status;
  throw error;
}

export async function api(path, options) {
  const res = await request(path, options);
  // 204: thành công nhưng không có nội dung, ví dụ xóa, đăng xuất
  return res.status === 204 ? null : res.json();
}

// Tải file về máy
export async function download(path, fileName) {
  const res = await request(path);
  const url = URL.createObjectURL(await res.blob());
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.click();
  URL.revokeObjectURL(url);
}

// Mã ví cá nhân của người đang đăng nhập
export async function loadWalletId() {
  const wallets = await api('/wallets');
  return wallets.find((wallet) => wallet.type === 'personal').id;
}

// Ví cá nhân và các danh mục trong đó, kể cả danh mục đang ẩn
export async function loadCategories() {
  const walletId = await loadWalletId();
  return { walletId, categories: await api(`/categories?walletId=${walletId}`) };
}
