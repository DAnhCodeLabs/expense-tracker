import { useState } from 'react';
import { Button, Popover } from 'antd';
import { CheckCircleFilled, QuestionCircleOutlined } from '@ant-design/icons';
import AnimatedMoney from '../../components/AnimatedMoney.jsx';
import BanknoteCard from '../../components/BanknoteCard.jsx';
import { formatMoney } from '../../utils/format.js';
import SettlementForm from './SettlementForm.jsx';

// Ai cần gửi ai bao nhiêu. debt.balance dương: người kia cần gửi mình, âm: mình cần gửi
export default function DebtCard({ wallet, debt, onSaved }) {
  const [isFormOpen, setIsFormOpen] = useState(false);
  const partnerName = wallet.partner.name;
  const balance = debt?.balance ?? 0;
  const isMyDebt = balance < 0;

  function handleSaved() {
    setIsFormOpen(false);
    onSaved();
  }

  return (
    <BanknoteCard label="Ai cần gửi ai" tone="couple">
      <div className={debt ? 'animate-appear' : 'invisible'}>
        <p className="truncate text-sm text-white/80">{describeDebt(balance, partnerName)}</p>
        <p className="text-3xl leading-tight font-semibold max-[23rem]:text-2xl sm:text-4xl">
          {balance === 0 && <CheckCircleFilled className="mr-2 animate-pop text-2xl text-emerald-300" />}
          <AnimatedMoney amount={Math.abs(balance)} />
        </p>
      </div>

      <div className="mt-2 flex flex-wrap items-center justify-center gap-2">
        {isMyDebt && !wallet.isReadOnly && (
          <Button shape="round" onClick={() => setIsFormOpen(true)} className="animate-pop font-semibold">
            Ghi nhận đã gửi
          </Button>
        )}
        <Popover
          trigger="click"
          title="Cách tính"
          content={debt && <Explanation debt={debt} partnerName={partnerName} />}
        >
          <Button
            type="text"
            size="small"
            icon={<QuestionCircleOutlined />}
            disabled={!debt}
            className="text-white/80! hover:bg-white/15!"
          >
            Xem cách tính
          </Button>
        </Popover>
      </div>

      <SettlementForm
        open={isFormOpen}
        walletId={wallet.id}
        partnerName={partnerName}
        debt={Math.abs(balance)}
        onClose={() => setIsFormOpen(false)}
        onSaved={handleSaved}
      />
    </BanknoteCard>
  );
}

function describeDebt(balance, partnerName) {
  if (balance > 0) return `${partnerName} cần gửi bạn`;
  if (balance < 0) return `Bạn cần gửi ${partnerName}`;
  return 'Hai bạn không ai nợ ai';
}

// Từng bước ra số tiền, để hai người cùng kiểm tra được
function Explanation({ debt, partnerName }) {
  const { paid, sent, balance } = debt;
  const half = Math.trunc((paid.mine + paid.partner) / 2);
  const rows = [
    ['Tổng chi chung', paid.mine + paid.partner],
    ['Phần của mỗi người', half],
    ['Bạn đã trả', paid.mine],
    [`${partnerName} đã trả`, paid.partner],
    [`Bạn đã gửi ${partnerName}`, sent.mine],
    [`${partnerName} đã gửi bạn`, sent.partner],
  ];

  return (
    <dl className="w-68 max-w-full text-sm">
      {rows.map(([label, amount]) => (
        <div key={label} className="flex justify-between gap-3 py-1">
          <dt className="min-w-0 truncate text-ink/70">{label}</dt>
          <dd className="shrink-0 tabular-nums">{formatMoney(amount)}</dd>
        </div>
      ))}
      <div className="mt-1 flex justify-between gap-3 border-t border-ink/10 pt-2 font-semibold">
        <dt className="min-w-0 truncate">{describeDebt(balance, partnerName)}</dt>
        <dd className="shrink-0 tabular-nums">{formatMoney(Math.abs(balance))}</dd>
      </div>
    </dl>
  );
}
