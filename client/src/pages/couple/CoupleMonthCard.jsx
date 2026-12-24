import BanknoteCard from '../../components/BanknoteCard.jsx';
import SplitBar from '../../components/SplitBar.jsx';
import { formatMoney } from '../../utils/format.js';

// Tổng chi chung của tháng ở đầu trang Giao dịch, và mỗi người đã trả bao nhiêu
export default function CoupleMonthCard({ mine = 0, partner = 0, partnerName, isLoading }) {
  const figures = [
    ['Bạn đã trả', mine],
    ['Tổng chi chung', mine + partner],
    [`${partnerName} đã trả`, partner],
  ];

  return (
    <BanknoteCard label="Tổng kết tháng" tone="couple">
      {/* Ba cột rộng bằng nhau, để chữ đứng yên khi số thật về. Số cực dài thì tự xuống hàng */}
      <div className="flex flex-wrap gap-x-2 gap-y-1">
        {figures.map(([label, amount]) => (
          <div key={label} className="min-w-fit flex-1 basis-0">
            <p className="mx-auto max-w-32 truncate text-sm text-white/80 sm:max-w-52">{label}</p>
            <p
              key={isLoading ? 'loading' : amount}
              className={`font-semibold whitespace-nowrap tabular-nums sm:text-xl ${isLoading ? 'invisible' : 'animate-appear'}`}
            >
              {formatMoney(amount)}
            </p>
          </div>
        ))}
      </div>
      <SplitBar mine={mine} partner={partner} className="mx-auto mt-2 h-2 max-w-md tall:mt-3" />
    </BanknoteCard>
  );
}
