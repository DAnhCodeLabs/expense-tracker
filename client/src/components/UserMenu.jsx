import { useState } from 'react';
import { App, Dropdown } from 'antd';
import { LockOutlined, LogoutOutlined, UpOutlined } from '@ant-design/icons';
import ChangePasswordForm from '../pages/auth/ChangePasswordForm.jsx';
import { api } from '../utils/api.js';

// Tên người dùng, chạm vào thì mở menu đổi mật khẩu và đăng xuất.
// Điện thoại: góc phải trên, chỉ hiện chữ cái đầu. Máy tính: cuối menu bên trái
export default function UserMenu({ user, onLogout }) {
  // key tăng mỗi lần mở để form luôn trống, không còn mật khẩu của lần trước
  const [form, setForm] = useState({ key: 0, open: false });
  const { message, modal } = App.useApp();

  async function logout() {
    try {
      await api('/auth/logout', { method: 'POST' });
      onLogout();
    } catch (err) {
      message.error(err.message);
    }
  }

  function confirmLogout() {
    modal.confirm({
      title: 'Đăng xuất?',
      content: 'Dữ liệu của bạn vẫn được giữ nguyên. Lần sau bạn cần đăng nhập lại.',
      okText: 'Đăng xuất',
      cancelText: 'Ở lại',
      centered: true,
      // Trả về promise: nút hiện đang xử lý tới khi xong
      onOk: logout,
    });
  }

  const items = [
    {
      key: 'password',
      label: 'Đổi mật khẩu',
      icon: <LockOutlined />,
      onClick: () => setForm(({ key }) => ({ key: key + 1, open: true })),
    },
    { type: 'divider' },
    { key: 'logout', label: 'Đăng xuất', icon: <LogoutOutlined />, danger: true, onClick: confirmLogout },
  ];

  return (
    <div className="col-start-2 row-start-1 flex items-center px-3 md:col-start-1 md:row-start-3 md:px-4 md:py-5">
      <Dropdown menu={{ items }} trigger={['click']} placement="bottomRight">
        <button
          type="button"
          aria-label="Tài khoản"
          title={user.email}
          className="group flex cursor-pointer items-center gap-3 rounded-2xl text-left transition-colors focus-visible:outline-2 focus-visible:outline-white md:w-full md:p-2 md:hover:bg-white/10"
        >
          <span
            aria-hidden="true"
            className="flex size-9 shrink-0 items-center justify-center rounded-full bg-white/15 font-semibold transition-transform duration-300 group-hover:scale-105"
          >
            {user.name.at(0).toUpperCase()}
          </span>
          <span className="hidden min-w-0 flex-1 truncate md:block">{user.name}</span>
          <UpOutlined aria-hidden="true" className="hidden! text-xs opacity-70 md:block!" />
        </button>
      </Dropdown>

      <ChangePasswordForm
        key={form.key}
        open={form.open}
        onClose={() => setForm((current) => ({ ...current, open: false }))}
      />
    </div>
  );
}
