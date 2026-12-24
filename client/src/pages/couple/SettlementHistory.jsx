import dayjs from 'dayjs';
import { App, Button } from 'antd';
import { ArrowRightOutlined, DeleteOutlined } from '@ant-design/icons';
import { api } from '../../utils/api.js';
import { formatMoney } from '../../utils/format.js';
import { stagger } from '../../utils/transition.js';

// Những lần đã gửi tiền cho nhau, mới nhất ở trên. Ai ghi thì người đó xóa được
export default function SettlementHistory({ wallet, items, onChanged }) {
  const { message, modal } = App.useApp();
  const partnerName = wallet.partner.name;

  function confirmRemove(item) {
    modal.confirm({
      title: `Xóa lần gửi ${formatMoney(item.amount)}?`,
      content: 'Chỉ xóa khi bạn ghi nhầm. Số tiền cần gửi sẽ được tính lại.',
      okText: 'Xóa',
      okButtonProps: { danger: true },
      cancelText: 'Giữ lại',
      centered: true,
      onOk: async () => {
        try {
          await api(`/settlements/${item.id}`, { method: 'DELETE' });
          message.success('Đã xóa');
          onChanged();
        } catch (err) {
          message.error(err.message);
        }
      },
    });
  }

  if (items.length === 0) {
    return <p className="py-4 text-center text-ink/70">Chưa có lần gửi tiền nào</p>;
  }

  return (
    <ul className="max-h-72 divide-y divide-ink/5 overflow-y-auto">
      {items.map((item, index) => (
        <li
          key={item.id}
          data-slide={item.id}
          className="flex animate-rise items-center gap-3 py-2"
          style={{ animationDelay: stagger(index) }}
        >
          <span
            aria-hidden="true"
            className={`flex size-9 shrink-0 items-center justify-center rounded-2xl ${item.isMine ? 'bg-note/10 text-note' : 'bg-partner/20 text-ink'}`}
          >
            <ArrowRightOutlined className={item.isMine ? '' : 'rotate-180'} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate font-semibold">
              {item.isMine ? `Bạn gửi ${partnerName}` : `${partnerName} gửi bạn`}
            </span>
            <span className="block text-sm text-ink/70">{dayjs(item.date).format('D/M/YYYY')}</span>
          </span>
          <span className="shrink-0 font-semibold tabular-nums">{formatMoney(item.amount)}</span>
          {/* Luôn chừa chỗ cho nút xóa để các số tiền thẳng hàng */}
          <span className="w-8 shrink-0">
            {item.isMine && !wallet.isReadOnly && (
              <Button type="text" aria-label="Xóa lần gửi này" icon={<DeleteOutlined />} onClick={() => confirmRemove(item)} />
            )}
          </span>
        </li>
      ))}
    </ul>
  );
}
