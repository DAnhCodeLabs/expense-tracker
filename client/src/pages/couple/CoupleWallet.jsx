import { useEffect, useState } from 'react';
import { Button, Result, Spin } from 'antd';
import PageOutlet from '../../components/PageOutlet.jsx';
import { api } from '../../utils/api.js';
import ConnectCouple from './ConnectCouple.jsx';

const CHECK_EVERY = 4000;

// Ví đôi: chưa kết nối thì hiện trang kết nối, kết nối rồi thì hiện trang đang mở
export default function CoupleWallet() {
  // undefined: đang tải, null: chưa có ví đôi
  const [wallet, setWallet] = useState();
  const [error, setError] = useState('');
  const isWaiting = Boolean(wallet?.inviteCode);

  async function load() {
    setError('');
    try {
      const wallets = await api('/wallets');
      setWallet(wallets.find((item) => item.type === 'couple') ?? null);
    } catch (err) {
      setError(err.message);
    }
  }
  useEffect(() => {
    load();
  }, []);

  // Đang chờ người kia nhập mã thì hỏi lại server đều đặn
  useEffect(() => {
    if (!isWaiting) return;
    const timer = setInterval(load, CHECK_EVERY);
    return () => clearInterval(timer);
  }, [isWaiting]);

  if (error) {
    return <Result status="warning" title={error} extra={<Button onClick={load}>Tải lại</Button>} />;
  }
  if (wallet === undefined) {
    return (
      <div className="flex h-full items-center justify-center">
        <Spin delay={300} />
      </div>
    );
  }
  if (!wallet || isWaiting) return <ConnectCouple wallet={wallet} onChanged={load} />;

  // Người kia đã rời ví: chỉ xem lại, không ghi thêm
  return <PageOutlet wallet={{ ...wallet, isReadOnly: wallet.partner.hasLeft, reload: load }} />;
}
