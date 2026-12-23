import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { LockOutlined } from '@ant-design/icons';
import Showcase from './Showcase.jsx';

export default function AuthLayout() {
  const { pathname } = useLocation();

  return (
    // Điện thoại: form nằm dưới, phần giới thiệu lấy hết chỗ còn lại. Từ máy tính bảng: hai cột
    <div className="flex min-h-dvh flex-col bg-ink md:grid md:grid-cols-2 lg:grid-cols-[1.2fr_1fr]">
      <Showcase />

      <main className="flex min-h-[32rem] flex-col tall:min-h-[35.5rem] items-center rounded-t-3xl bg-white px-6 pt-5 pb-4 text-ink md:min-h-0! md:justify-center md:rounded-none md:rounded-l-[2.5rem] md:py-6">
        <div className="flex w-full max-w-sm grow flex-col md:grow-0">
          <AuthTabs isRegister={pathname === '/register'} />
          {/* key đổi theo trang để hiệu ứng chạy lại khi chuyển giữa đăng nhập và đăng ký */}
          <div key={pathname} className="my-auto">
            <Outlet />
          </div>
          <p className="mt-6 hidden items-start gap-2 border-t border-ink/10 pt-4 text-sm text-ink/70 md:tall:flex">
            <LockOutlined className="mt-1" />
            Ví cá nhân chỉ mình bạn xem được, kể cả khi đã kết nối với người yêu.
          </p>
        </div>
      </main>
    </div>
  );
}

function AuthTabs({ isRegister }) {
  const tabClass =
    'relative rounded-lg py-2.5 text-center font-semibold text-ink! focus-visible:outline-2 focus-visible:outline-note';

  return (
    <nav className="relative mb-5 grid grid-cols-2 rounded-xl bg-ink/6 p-1">
      {/* Nền trắng trượt theo trang đang mở */}
      <span
        aria-hidden="true"
        className={`absolute inset-y-1 left-1 w-[calc(50%-0.25rem)] rounded-lg bg-white shadow-sm transition-transform duration-300 ${isRegister ? 'translate-x-full' : ''}`}
      />
      <NavLink to="/login" className={tabClass}>
        Đăng nhập
      </NavLink>
      <NavLink to="/register" className={tabClass}>
        Đăng ký
      </NavLink>
    </nav>
  );
}
