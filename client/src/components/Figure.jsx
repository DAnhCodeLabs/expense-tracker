import { ArrowDownOutlined, ArrowUpOutlined } from '@ant-design/icons';
import AnimatedMoney from './AnimatedMoney.jsx';

// Một chỉ số: nhãn, số tiền và dòng giải thích nhỏ. Chấm màu trùng với màu cột trong biểu đồ
export function Figure({ label, color, amount, className = '', children }) {
  return (
    <div className={`flex-1 whitespace-nowrap ${className}`}>
      <p className="inline-block max-w-52 truncate align-bottom text-sm text-ink/70">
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
export function Change({ now, before, period, isUpGood = false }) {
  if (!before) return <span className="text-ink/60">Chưa có số để so</span>;

  const percent = Math.round(((now - before) / before) * 100);
  if (percent === 0) return <span className="text-ink/60">Không đổi</span>;

  const isUp = percent > 0;
  const color = isUp === isUpGood ? 'text-emerald-700' : 'text-red-700';
  return (
    // key đổi theo số để hiệu ứng chạy lại khi đổi tháng
    <span key={percent} className={`inline-block animate-appear font-semibold ${color}`}>
      {isUp ? <ArrowUpOutlined aria-label="Tăng" /> : <ArrowDownOutlined aria-label="Giảm" />}{' '}
      {Math.min(999, Math.abs(percent))}%
      <span className="hidden font-normal text-ink/60 lg:inline"> so với {period}</span>
    </span>
  );
}
