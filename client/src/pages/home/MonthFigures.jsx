import { ArrowDownOutlined, ArrowUpOutlined } from '@ant-design/icons';
import AnimatedMoney from '../../components/AnimatedMoney.jsx';

const GOOD = 'text-emerald-700';
const BAD = 'text-red-700';

// Thu, chi, chênh lệch của tháng đang xem. month là undefined khi đang tải
export default function MonthFigures({ month, isCurrent }) {
  const income = month?.income ?? 0;
  const expense = month?.expense ?? 0;
  const difference = income - expense;
  // Tháng này chưa hết nên server chỉ lấy cùng số ngày của tháng trước
  const period = isCurrent ? 'cùng kỳ tháng trước' : 'tháng trước';

  return (
    <div className={`flex flex-wrap gap-x-3 gap-y-2 ${month ? '' : 'invisible'}`}>
      <Figure label="Thu" color="bg-gold" amount={income}>
        <Change now={income} before={month?.previous.income} period={period} isUpGood />
      </Figure>
      <Figure label="Chi" color="bg-note" amount={expense}>
        <Change now={expense} before={month?.previous.expense} period={period} />
      </Figure>
      <Figure label="Chênh lệch" amount={difference}>
        <Saving income={income} difference={difference} />
      </Figure>
    </div>
  );
}

// Chấm màu trùng với màu cột trong biểu đồ bên dưới
function Figure({ label, color, amount, children }) {
  return (
    <div className="flex-1 whitespace-nowrap">
      <p className="text-sm text-ink/70">
        {color && <span aria-hidden="true" className={`mr-1.5 inline-block size-2.5 rounded-full ${color}`} />}
        {label}
      </p>
      <p className="font-semibold sm:text-lg lg:text-2xl">
        <AnimatedMoney amount={amount} />
      </p>
      <p className="text-xs sm:text-sm">{children}</p>
    </div>
  );
}

// Tăng hay giảm bao nhiêu so với trước. period: tên khoảng thời gian đem so
function Change({ now, before, period, isUpGood = false }) {
  if (!before) return <span className="text-ink/60">Chưa có số để so</span>;

  const percent = Math.round(((now - before) / before) * 100);
  if (percent === 0) return <span className="text-ink/60">Không đổi</span>;

  const isUp = percent > 0;
  const color = isUp === isUpGood ? GOOD : BAD;
  return (
    // key đổi theo số để hiệu ứng chạy lại khi đổi tháng
    <span key={percent} className={`inline-block animate-appear font-semibold ${color}`}>
      {isUp ? <ArrowUpOutlined aria-label="Tăng" /> : <ArrowDownOutlined aria-label="Giảm" />}{' '}
      {Math.min(999, Math.abs(percent))}%
      <span className="hidden font-normal text-ink/60 lg:inline"> so với {period}</span>
    </span>
  );
}

// Để dành được bao nhiêu phần của khoản thu
function Saving({ income, difference }) {
  if (difference < 0) return <span className={`font-semibold ${BAD}`}>Chi vượt thu</span>;
  if (difference === 0) return <span className="text-ink/60">Chưa để dành</span>;
  return (
    <span className={`font-semibold ${GOOD}`}>Để dành {Math.round((difference / income) * 100)}%</span>
  );
}
