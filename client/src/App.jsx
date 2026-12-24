import { lazy, useEffect, useState } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { Button, Result, Spin } from 'antd';
import { api } from './api.js';
import AppLayout from './AppLayout.jsx';
import AuthLayout from './auth/AuthLayout.jsx';
import Login from './auth/Login.jsx';
import Register from './auth/Register.jsx';
import Home from './Home.jsx';

// Chỉ tải mã của trang khi mở tới, để màn hình đầu tiên hiện nhanh hơn
const Categories = lazy(() => import('./categories/Categories.jsx'));
const Transactions = lazy(() => import('./transactions/Transactions.jsx'));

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
          <Route path="/" element={<Home user={user} />} />
          <Route path="/transactions" element={<Transactions />} />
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
