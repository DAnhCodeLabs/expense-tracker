import { useState } from 'react';
import dayjs from 'dayjs';
import { Button } from 'antd';
import { InboxOutlined } from '@ant-design/icons';
import { CategoryIcon } from '../../components/CategoryIcon.jsx';
import { formatSigned } from '../../utils/format.js';
import { stagger } from '../../utils/transition.js';

// Danh mục vừa được tạo ở nơi khác sau khi trang này đã tải
const UNKNOWN_CATEGORY = { name: 'Danh mục khác', icon: 'other' };

export default function TransactionList({
  data,
  categories,
  partnerName,
  isDimmed,
  isFiltered,
  isReadOnly,
  onClearFilter,
  onLoadMore,
  onOpen,
}) {
  if (data.count === 0) {
    return <Empty isFiltered={isFiltered} isReadOnly={isReadOnly} onClearFilter={onClearFilter} />;
  }

  const days = groupByDate(data.items);
  const remaining = data.count - data.items.length;

  return (
    <div className={`pb-24 transition-opacity duration-300 ${isDimmed ? 'opacity-50' : ''}`}>
      {days.map(([date, items], dayIndex) => (
        <section key={date} className="animate-rise" style={{ animationDelay: stagger(dayIndex) }}>
          <h2 className="sticky top-0 z-1 flex justify-between bg-white px-4 pt-4 pb-2 text-sm text-ink/70 sm:px-6">
            <span>{formatDay(date)}</span>
            <span className="tabular-nums">{formatSigned(data.dayTotals[date])}</span>
          </h2>
          <ul>
            {items.map((item) => (
              <li key={item.id} data-slide={item.id}>
                <Row
                  item={item}
                  partnerName={partnerName}
                  category={
                    categories.find((category) => category.id === item.categoryId) ??
                    UNKNOWN_CATEGORY
                  }
                  onClick={() => onOpen(item)}
                />
              </li>
            ))}
          </ul>
        </section>
      ))}
      {remaining > 0 && <LoadMore remaining={remaining} onClick={onLoadMore} />}
    </div>
  );
}

// Có partnerName là ví đôi: hiện thêm ai đã trả
function Row({ item, category, partnerName, onClick }) {
  const isIncome = item.type === 'income';

  return (
    <button
      type="button"
      onClick={onClick}
      className="group flex w-full cursor-pointer items-center gap-3 px-4 py-2 text-left transition hover:bg-paper focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-note sm:gap-4 sm:px-6"
    >
      <CategoryIcon
        icon={category.icon}
        type={item.type}
        className="size-11 shrink-0 text-xl duration-300 group-hover:scale-110"
      />
      <span className="min-w-0 flex-1">
        <span className="block truncate font-semibold">{category.name}</span>
        <span className="block truncate text-sm text-ink/70">
          {partnerName && (
            <>
              <span
                aria-hidden="true"
                className={`mr-1.5 inline-block size-2.5 rounded-full ${item.isMine ? 'bg-note' : 'bg-partner'}`}
              />
              {item.isMine ? 'Bạn trả' : `${partnerName} trả`}
              {item.note && ' · '}
            </>
          )}
          {item.note}
        </span>
      </span>
      <span className={`shrink-0 font-semibold tabular-nums ${isIncome ? 'text-gold-dark' : ''}`}>
        {formatSigned(isIncome ? item.amount : -item.amount)}
      </span>
    </button>
  );
}

function LoadMore({ remaining, onClick }) {
  const [loading, setLoading] = useState(false);

  async function handleClick() {
    setLoading(true);
    await onClick();
    setLoading(false);
  }

  return (
    <div className="pt-4 text-center">
      <Button loading={loading} onClick={handleClick}>
        Xem thêm {remaining} khoản
      </Button>
    </div>
  );
}

function Empty({ isFiltered, isReadOnly, onClearFilter }) {
  return (
    <div className="flex min-h-full animate-rise flex-col items-center justify-center gap-2 px-6 pt-4 pb-20 text-center">
      <span
        aria-hidden="true"
        className="flex size-14 items-center justify-center rounded-2xl bg-note/10 text-2xl text-note"
      >
        <InboxOutlined />
      </span>
      <p className="font-semibold">
        {isFiltered ? 'Không tìm thấy khoản nào' : 'Tháng này chưa có khoản nào'}
      </p>
      {isFiltered && <Button onClick={onClearFilter}>Bỏ lọc</Button>}
      {!isFiltered && !isReadOnly && (
        <p className="text-sm text-ink/70">Bấm "Ghi khoản mới" để bắt đầu.</p>
      )}
    </div>
  );
}

// Trả về [ngày, các khoản trong ngày], giữ nguyên thứ tự. Không dùng Object.groupBy vì Safari cũ chưa có
function groupByDate(items) {
  const days = new Map();
  for (const item of items) {
    if (!days.has(item.date)) days.set(item.date, []);
    days.get(item.date).push(item);
  }
  return [...days];
}

function formatDay(date) {
  const day = dayjs(date);
  if (day.isSame(dayjs(), 'day')) return 'Hôm nay';
  if (day.isSame(dayjs().subtract(1, 'day'), 'day')) return 'Hôm qua';
  const text = day.format('dddd, D/M');
  return text.charAt(0).toUpperCase() + text.slice(1);
}
