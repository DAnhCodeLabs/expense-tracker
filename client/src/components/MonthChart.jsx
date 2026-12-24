import dayjs from 'dayjs';
import { Tooltip } from 'antd';
import { formatMoney, formatShortMoney } from '../utils/format.js';
import { stagger } from '../utils/transition.js';

// Mỗi tháng hai cột. Chạm vào một tháng để xem chi tiết tháng đó.
// series: hai loại cột, mỗi loại gồm name, color và field là tên trường số tiền trong months
export default function MonthChart({ months, series, selectedIndex, onSelect }) {
  const highest = Math.max(...months.flatMap((item) => series.map(({ field }) => item[field])));
  if (highest === 0) {
    return <p className="m-auto py-10 text-center text-ink/70">Biểu đồ sẽ hiện khi bạn ghi khoản đầu tiên</p>;
  }

  const lines = getAxisLines(highest);
  const top = lines.at(-1);

  return (
    <div className="my-auto pt-2">
      <div className="relative ml-12 h-40 tall:h-48">
        {/* Vạch ngang kèm số tiền */}
        {lines.map((amount) => (
          <div
            key={amount}
            aria-hidden="true"
            className="absolute inset-x-0 border-t border-ink/10"
            style={{ bottom: `${(amount / top) * 100}%` }}
          >
            <span className="absolute right-full -translate-y-1/2 pr-2 text-xs whitespace-nowrap text-ink/60 tabular-nums">
              {formatShortMoney(amount)}
            </span>
          </div>
        ))}

        {/* Nền xanh nhạt trượt tới tháng đang xem */}
        <span
          aria-hidden="true"
          className="absolute -bottom-8 top-0 w-1/6 rounded-xl bg-note/10 transition-transform duration-300"
          style={{ transform: `translateX(${selectedIndex * 100}%)` }}
        />

        <div className="absolute inset-x-0 top-0 -bottom-8 grid grid-cols-6">
          {months.map((item, index) => {
            const monthName = dayjs(item.month).format('[Tháng] M/YYYY');
            const detail = series.map(({ name, field }) => `${name} ${formatMoney(item[field])}`).join(', ');
            const isSelected = index === selectedIndex;
            return (
              <Tooltip key={item.month} title={`${monthName}: ${detail}`}>
                <button
                  type="button"
                  aria-label={`${monthName}: ${detail}`}
                  aria-pressed={isSelected}
                  onClick={() => onSelect(index)}
                  className="group flex cursor-pointer flex-col rounded-xl focus-visible:outline-2 focus-visible:outline-note"
                >
                  <span className="flex w-full flex-1 items-end justify-center gap-0.5">
                    {series.map(({ field, color }) => (
                      <Column key={field} percent={(item[field] / top) * 100} color={color} delay={stagger(index * 2)} />
                    ))}
                  </span>
                  <span className={`h-8 w-full pt-1.5 text-sm ${isSelected ? 'font-semibold' : 'text-ink/70'}`}>
                    T{dayjs(item.month).format('M')}
                  </span>
                </button>
              </Tooltip>
            );
          })}
        </div>
      </div>
      {/* Chừa chỗ cho hàng tên tháng */}
      <div className="h-8" />
    </div>
  );
}

function Column({ percent, color, delay }) {
  return (
    <span
      className={`w-3 origin-bottom animate-grow rounded-t-sm transition-opacity group-hover:opacity-80 sm:w-5 ${color}`}
      style={{ height: `${percent}%`, animationDelay: delay }}
    />
  );
}

// Các mốc tròn số cho trục tiền. Ví dụ cao nhất là 17 triệu thì được 0, 5, 10, 15, 20 triệu
function getAxisLines(highest) {
  const roughStep = highest / 4;
  const power = 10 ** Math.floor(Math.log10(roughStep));
  const step = [1, 2, 5, 10].map((times) => times * power).find((value) => value >= roughStep);

  const lines = [0];
  while (lines.at(-1) < highest) lines.push(lines.at(-1) + step);
  return lines;
}
