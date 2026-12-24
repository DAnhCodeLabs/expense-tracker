import { useEffect, useState } from 'react';
import { Navigate, Route, Routes, useOutletContext } from 'react-router-dom';
import { Button, Result, Spin } from 'antd';
import { api } from './utils/api.js';
import AppLayout from './components/AppLayout.jsx';
import AuthLayout from './pages/auth/AuthLayout.jsx';
import Login from './pages/auth/Login.jsx';
import Register from './pages/auth/Register.jsx';
import CoupleHome from './pages/couple/CoupleHome.jsx';
import Home from './pages/home/Home.jsx';
import { Budgets, Categories, ExcelPreview, Transactions } from './pages/lazyPages.js';

export default function App() {
  // undefined: chưa biết, null: chưa đăng nhập
  const [user, setUser] = useState();
  const [error, setError] = useState('');

  // Mở trang là hỏi server xem mình đang đăng nhập với tên ai
  useEffect(() => {
    api('/auth/me')
      .then(setUser)
      .catch((err) => (err.status === 401 ? setUser(null) : setError(err.message)));
  }, []);

  if (error) {
    return (
      <Result
        status="warning"
        title={error}
        extra={<Button onClick={() => window.location.reload()}>Tải lại trang</Button>}
      />
    );
  }
  if (user === undefined) return <Spin fullscreen delay={300} />;

  return (
    <Routes>
      {user ? (
        <Route element={<AppLayout user={user} onLogout={() => setUser(null)} />}>
          <Route path="/" element={<HomeOfWallet user={user} />} />
          <Route path="/transactions" element={<Transactions />} />
          <Route path="/transactions/excel" element={<ExcelPreview />} />
          <Route path="/budgets" element={<Budgets />} />
          <Route path="/categories" element={<Categories />} />
        </Route>
      ) : (
        <Route element={<AuthLayout />}>
          <Route path="/login" element={<Login onSuccess={setUser} />} />
          <Route path="/register" element={<Register onSuccess={setUser} />} />
        </Route>
      )}
      <Route path="*" element={<Navigate to={user ? '/' : '/login'} replace />} />
    </Routes>
  );
}

// Mỗi loại ví có một trang Tổng quan riêng, các trang còn lại dùng chung
function HomeOfWallet({ user }) {
  const wallet = useOutletContext();
  return wallet.type === 'couple' ? <CoupleHome wallet={wallet} /> : <Home user={user} />;
}
