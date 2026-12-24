import { useEffect, useState } from 'react';
import dayjs from 'dayjs';
import { App, Button, Dropdown, Result } from 'antd';
import { LogoutOutlined, MoreOutlined } from '@ant-design/icons';
import CategorySpending from '../../components/CategorySpending.jsx';
import { Change, Figure } from '../../components/Figure.jsx';
import LoadingRows from '../../components/LoadingRows.jsx';
import MonthChart from '../../components/MonthChart.jsx';
import Panel from '../../components/Panel.jsx';
import SplitBar from '../../components/SplitBar.jsx';
import { api } from '../../utils/api.js';
import { withTransition } from '../../utils/transition.js';
import DebtCard from './DebtCard.jsx';
import ReadOnlyNotice from './ReadOnlyNotice.jsx';
import SettlementHistory from './SettlementHistory.jsx';

const CURRENT_MONTH = 5;

// Tổng quan của ví đôi: ai cần gửi ai, mỗi người đã trả bao nhiêu, chi vào đâu
export default function CoupleHome({ wallet }) {
  // { months, debt }, undefined khi đang tải
  const [data, setData] = useState();
  const [error, setError] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(CURRENT_MONTH);
  const month = data?.months[selectedIndex];
  const partnerName = wallet.partner.name;

  async function load() {
    setError('');
    try {
      const today = dayjs().format('YYYY-MM-DD');
      const [stats, debt] = await Promise.all([
        api(`/stats?walletId=${wallet.id}&today=${today}`),
        api(`/settlements?walletId=${wallet.id}`),
      ]);
      withTransition(() => setData({ months: stats.months, debt }));
    } catch (err) {
      setError(err.message);
    }
  }
  useEffect(() => {
    load();
  }, []);

  function selectMonth(index) {
    withTransition(() => setSelectedIndex(index));
  }

  const series = [
    { name: 'Bạn', field: 'mine', color: 'bg-note' },
    { name: partnerName, field: 'partner', color: 'bg-partner' },
  ];

  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto flex max-w-5xl flex-col gap-3 px-3 py-3 sm:px-8 tall:gap-4 tall:py-6">
        <title>Ví đôi | Quản lý chi tiêu</title>

        <header className="flex items-center justify-between gap-3 px-1">
          <div className="min-w-0">
            <h1 className="truncate text-xl font-semibold md:tall:text-3xl">Bạn và {partnerName}</h1>
            <p className="text-sm text-ink/70 first-letter:uppercase">{dayjs().format('dddd, D/M/YYYY')}</p>
          </div>
          <WalletMenu wallet={wallet} />
        </header>

        {wallet.isReadOnly && <ReadOnlyNotice partnerName={partnerName} />}

        {error ? (
          <Result status="warning" title={error} extra={<Button onClick={load}>Tải lại</Button>} />
        ) : (
          <>
            <DebtCard wallet={wallet} debt={data?.debt} onSaved={load} />

            <Panel title={`Tháng ${dayjs(month?.month).format('M/YYYY')}`} order={1}>
              <div className={month ? '' : 'invisible'}>
                {/* Điện thoại: tổng ở hàng trên, hai người chia đều hàng dưới. Rộng hơn: ba ô một hàng */}
                <div className="flex flex-wrap gap-x-3 gap-y-2 text-center sm:text-left">
                  <Figure
                    label="Tổng chi chung"
                    amount={month?.expense ?? 0}
                    className="max-sm:basis-full"
                  >
                    <Change
                      now={month?.expense ?? 0}
                      before={month?.previous.expense}
                      period={selectedIndex === CURRENT_MONTH ? 'cùng kỳ tháng trước' : 'tháng trước'}
                    />
                  </Figure>
                  {series.map(({ name, field, color }) => (
                    <Figure key={field} label={`${name} đã trả`} color={color} amount={month?.[field] ?? 0}>
                      <span className="text-ink/60">{formatShare(month?.[field], month?.expense)}</span>
                    </Figure>
                  ))}
                </div>
                <SplitBar mine={month?.mine ?? 0} partner={month?.partner ?? 0} className="mt-3 h-2" />
              </div>
            </Panel>

            <div className="grid gap-3 lg:grid-cols-[3fr_2fr] tall:gap-4">
              <Panel title="Mỗi người đã trả, 6 tháng" order={2}>
                {data ? (
                  <MonthChart months={data.months} series={series} selectedIndex={selectedIndex} onSelect={selectMonth} />
                ) : (
                  <LoadingRows />
                )}
              </Panel>
              <Panel title="Chi vào đâu" order={3}>
                {data ? <CategorySpending month={month} isReadOnly={wallet.isReadOnly} /> : <LoadingRows />}
              </Panel>
            </div>

            <Panel title="Lịch sử gửi tiền" order={4}>
              {data ? (
                <SettlementHistory wallet={wallet} items={data.debt.items} onChanged={load} />
              ) : (
                <LoadingRows />
              )}
            </Panel>
          </>
        )}
      </div>
    </div>
  );
}

function formatShare(amount, total) {
  if (!total) return '0%';
  return `${Math.round((amount / total) * 100)}% tổng chi`;
}

// Nút ba chấm: rời ví đôi
function WalletMenu({ wallet }) {
  const { message, modal } = App.useApp();

  function confirmLeave() {
    modal.confirm({
      title: 'Rời ví đôi?',
      content: wallet.isReadOnly
        ? 'Bạn là người cuối cùng trong ví, nên toàn bộ dữ liệu của ví sẽ bị xóa và không lấy lại được. Ví cá nhân không bị ảnh hưởng.'
        : `Bạn sẽ không xem được ví này nữa. ${wallet.partner.name} vẫn xem lại được lịch sử. Ví cá nhân của bạn không bị ảnh hưởng.`,
      okText: 'Rời ví',
      okButtonProps: { danger: true },
      cancelText: 'Ở lại',
      centered: true,
      onOk: async () => {
        try {
          await api(`/wallets/${wallet.id}/leave`, { method: 'POST' });
          message.success('Đã rời ví đôi');
          wallet.reload();
        } catch (err) {
          message.error(err.message);
        }
      },
    });
  }

  const items = [{ key: 'leave', label: 'Rời ví đôi', icon: <LogoutOutlined />, danger: true, onClick: confirmLeave }];
  return (
    <Dropdown menu={{ items }} trigger={['click']} placement="bottomRight">
      <Button shape="circle" aria-label="Tùy chọn ví đôi" icon={<MoreOutlined />} />
    </Dropdown>
  );
}
