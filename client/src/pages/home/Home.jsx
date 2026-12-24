import { useEffect, useState } from 'react';
import dayjs from 'dayjs';
import { Button, Result } from 'antd';
import LoadingRows from '../../components/LoadingRows.jsx';
import { api, loadWalletId } from '../../utils/api.js';
import { stagger, withTransition } from '../../utils/transition.js';
import BalanceCard from './BalanceCard.jsx';
import CategorySpending from './CategorySpending.jsx';
import MonthChart from './MonthChart.jsx';
import MonthFigures from './MonthFigures.jsx';

// Server trả về 6 tháng, tháng này nằm cuối cùng
const CURRENT_MONTH = 5;

export default function Home({ user }) {
  // { walletId, balance, openingBalance, months }, undefined khi đang tải
  const [data, setData] = useState();
  const [error, setError] = useState('');
  // Vị trí của tháng đang xem trong data.months
  const [selectedIndex, setSelectedIndex] = useState(CURRENT_MONTH);
  const month = data?.months[selectedIndex];

  async function load() {
    setError('');
    try {
      const walletId = await loadWalletId();
      const today = dayjs().format('YYYY-MM-DD');
      const stats = await api(`/stats?walletId=${walletId}&today=${today}`);
      setData({ walletId, ...stats });
    } catch (err) {
      setError(err.message);
    }
  }
  useEffect(() => {
    load();
  }, []);

  // Danh mục trượt tới thứ hạng mới khi đổi tháng
  function selectMonth(index) {
    withTransition(() => setSelectedIndex(index));
  }

  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto flex max-w-5xl flex-col gap-3 px-3 py-3 sm:px-8 tall:gap-4 tall:py-6">
        <title>Tổng quan | Quản lý chi tiêu</title>

        <header className="px-1">
          <h1 className="truncate text-xl font-semibold md:tall:text-3xl">Chào {user.name}!</h1>
          <p className="text-sm text-ink/70 first-letter:uppercase">{dayjs().format('dddd, D/M/YYYY')}</p>
        </header>

        {error ? (
          <Result status="warning" title={error} extra={<Button onClick={load}>Tải lại</Button>} />
        ) : (
          <>
            <BalanceCard
              balance={data?.balance}
              openingBalance={data?.openingBalance}
              walletId={data?.walletId}
              isLoading={!data}
              onSaved={load}
            />

            <Panel title={`Tháng ${dayjs(month?.month).format('M/YYYY')}`} order={1}>
              <MonthFigures month={month} isCurrent={selectedIndex === CURRENT_MONTH} />
            </Panel>

            <div className="grid gap-3 lg:grid-cols-[3fr_2fr] tall:gap-4">
              <Panel title="Thu chi 6 tháng" order={2}>
                {data ? (
                  <MonthChart months={data.months} selectedIndex={selectedIndex} onSelect={selectMonth} />
                ) : (
                  <LoadingRows />
                )}
              </Panel>
              <Panel title="Chi vào đâu" order={3}>
                {data ? <CategorySpending month={month} /> : <LoadingRows />}
              </Panel>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

// Khung trắng có tiêu đề. order: thứ tự hiện ra khi mở trang
function Panel({ title, order, children }) {
  return (
    <section
      aria-label={title}
      className="flex min-w-0 animate-rise flex-col rounded-3xl bg-white p-4 shadow-sm ring-1 ring-ink/5 sm:px-5"
      style={{ animationDelay: stagger(order * 2) }}
    >
      <h2 className="mb-2 font-semibold">{title}</h2>
      {children}
    </section>
  );
}
