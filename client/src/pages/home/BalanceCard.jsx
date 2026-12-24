import { useState } from 'react';
import { Button } from 'antd';
import { EditOutlined } from '@ant-design/icons';
import AnimatedMoney from '../../components/AnimatedMoney.jsx';
import BanknoteCard from '../../components/BanknoteCard.jsx';
import { formatMoney } from '../../utils/format.js';
import OpeningBalanceForm from './OpeningBalanceForm.jsx';

// Số tiền đang có = số tiền ban đầu + mọi khoản thu - mọi khoản chi
export default function BalanceCard({ walletId, balance = 0, openingBalance = 0, isLoading, onSaved }) {
  const [isFormOpen, setIsFormOpen] = useState(false);

  function handleSaved() {
    setIsFormOpen(false);
    onSaved();
  }

  return (
    <BanknoteCard label="Số dư hiện có">
      <p className="text-sm text-white/80">Số dư hiện có</p>
      <p
        className={`text-3xl leading-tight font-semibold max-[23rem]:text-2xl sm:text-4xl ${isLoading ? 'invisible' : ''}`}
      >
        <AnimatedMoney amount={balance} />
      </p>
      {balance < 0 && (
        <p className="mx-auto mt-1 max-w-md text-sm text-balance">
          Số dư đang âm. Có thể bạn đang nợ, hoặc ghi thiếu khoản thu hay số tiền ban đầu.
        </p>
      )}
      <Button
        type="text"
        size="small"
        icon={<EditOutlined />}
        disabled={isLoading}
        onClick={() => setIsFormOpen(true)}
        className="mt-1 text-white/80! hover:bg-white/15! max-[23rem]:text-xs!"
      >
        Số tiền ban đầu: {isLoading ? '...' : formatMoney(openingBalance)}
      </Button>

      <OpeningBalanceForm
        open={isFormOpen}
        walletId={walletId}
        openingBalance={openingBalance}
        onClose={() => setIsFormOpen(false)}
        onSaved={handleSaved}
      />
    </BanknoteCard>
  );
}
