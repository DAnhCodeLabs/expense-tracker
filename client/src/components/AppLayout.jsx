import { useEffect, useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { App, Button } from 'antd';
import {
  AppstoreOutlined,
  HomeOutlined,
  LogoutOutlined,
  PieChartOutlined,
  SwapOutlined,
} from '@ant-design/icons';
import { api } from '../utils/api.js';
import CoupleWallet from '../pages/couple/CoupleWallet.jsx';
import Logo from './Logo.jsx';
import PageOutlet from './PageOutlet.jsx';
import Rosette from './Rosette.jsx';
import { preloadPages } from '../pages/lazyPages.js';
import WalletSwitch from './WalletSwitch.jsx';

const PAGES = [
  { path: '/', label: 'Tổng quan', icon: <HomeOutlined /> },
  { path: '/transactions', label: 'Giao dịch', icon: <SwapOutlined /> },
  { path: '/budgets', label: 'Ngân sách', icon: <PieChartOutlined /> },
  { path: '/categories', label: 'Danh mục', icon: <AppstoreOutlined /> },
];

const PERSONAL = { type: 'personal' };
// Nhớ ví đang xem để tải lại trang vẫn ở ví đó
const STORAGE_KEY = 'walletType';

// Khung chung. Máy tính: menu bên trái. Điện thoại: menu dưới đáy
export default function AppLayout({ user, onLogout }) {
  const { pathname } = useLocation();
  const [walletType, setWalletType] = useState(() => localStorage.getItem(STORAGE_KEY) ?? 'personal');
  const isCouple = walletType === 'couple';

  function changeWallet(type) {
    localStorage.setItem(STORAGE_KEY, type);
    setWalletType(type);
  }

  function handleLogout() {
    // Người đăng nhập sau bắt đầu ở ví cá nhân
    localStorage.removeItem(STORAGE_KEY);
    onLogout();
  }

  // Tải sẵn các trang khác khi rảnh, để lần đầu chuyển trang không phải chờ
  useEffect(() => {
    const timer = setTimeout(preloadPages, 1000);
    return () => clearTimeout(timer);
  }, []);

  return (
    <div className="relative isolate grid h-dvh grid-cols-[1fr_auto] grid-rows-[auto_minmax(0,1fr)_auto] overflow-hidden bg-ink text-white md:grid-cols-[var(--sidebar)_minmax(0,1fr)]">
      <div aria-hidden="true" className="absolute inset-0 -z-10 overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_0%_0%,#0b5c8a_0%,transparent_45%)]" />
        {/* Ánh hồng hiện dần khi xem ví đôi */}
        <div
          className={`absolute inset-0 bg-[radial-gradient(circle_at_0%_0%,#8a3359_0%,transparent_45%)] transition-opacity duration-700 ${isCouple ? '' : 'opacity-0'}`}
        />
        <Rosette className="absolute -bottom-40 -left-40 hidden w-96 text-sky-300/30 md:block" />
      </div>

      <div className="flex items-center gap-2 px-3 py-2.5 md:flex-col md:items-stretch md:gap-5 md:px-6 md:pt-7 md:pb-3">
        <Logo isCompact />
        <WalletSwitch type={walletType} onChange={changeWallet} />
      </div>

      <Menu pathname={pathname} />

      <UserBox user={user} onLogout={handleLogout} />

      <main className="col-span-2 row-start-2 min-h-0 overflow-hidden rounded-3xl bg-paper text-ink md:col-span-1 md:col-start-2 md:row-span-3 md:row-start-1 md:rounded-none md:rounded-l-[2.5rem]">
        {isCouple ? <CoupleWallet /> : <PageOutlet wallet={PERSONAL} />}
      </main>
    </div>
  );
}

function Menu({ pathname }) {
  const current = PAGES.findIndex((page) => page.path === pathname);

  return (
    <nav
      style={{ '--current': current, '--count': PAGES.length }}
      className="relative col-span-2 row-start-3 m-2 flex md:col-span-1 md:row-start-2 md:mx-4 md:my-2 md:flex-col"
    >
      {/* Nền sáng trượt tới trang đang mở: sang ngang trên điện thoại, lên xuống trên máy tính */}
      <span
        aria-hidden="true"
        className="absolute h-full w-[calc(100%/var(--count))] translate-x-[calc(var(--current)*100%)] rounded-2xl bg-white/15 transition-transform duration-300 md:h-12 md:w-full md:translate-x-0 md:translate-y-[calc(var(--current)*100%)]"
      />
      {PAGES.map((page) => (
        <NavLink
          key={page.path}
          to={page.path}
          end
          className="relative flex flex-1 flex-col items-center gap-0.5 rounded-2xl py-2 text-sm text-white! focus-visible:outline-2 focus-visible:outline-white md:h-12 md:flex-none md:flex-row md:gap-3 md:px-4 md:text-base"
        >
          <span aria-hidden="true" className="text-lg">
            {page.icon}
          </span>
          {page.label}
        </NavLink>
      ))}
    </nav>
  );
}

function UserBox({ user, onLogout }) {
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

  return (
    <div className="col-start-2 row-start-1 flex items-center gap-3 px-3 md:col-start-1 md:row-start-3 md:px-6 md:py-6">
      <span
        aria-hidden="true"
        className="hidden size-9 shrink-0 items-center justify-center rounded-full bg-white/15 font-semibold md:flex"
      >
        {user.name.at(0).toUpperCase()}
      </span>
      <span className="hidden min-w-0 flex-1 truncate md:block" title={user.email}>
        {user.name}
      </span>
      <Button
        type="text"
        aria-label="Đăng xuất"
        title="Đăng xuất"
        icon={<LogoutOutlined />}
        onClick={confirmLogout}
        className="text-white! hover:bg-white/15!"
      />
    </div>
  );
}
