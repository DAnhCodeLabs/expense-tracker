import { Change, Figure } from '../../components/Figure.jsx';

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

// Để dành được bao nhiêu phần của khoản thu
function Saving({ income, difference }) {
  if (difference < 0) return <span className="font-semibold text-red-700">Chi vượt thu</span>;
  if (difference === 0) return <span className="text-ink/60">Chưa để dành</span>;
  return (
    <span className="font-semibold text-emerald-700">Để dành {Math.round((difference / income) * 100)}%</span>
  );
}
