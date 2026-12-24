import ProgressBar from '../../components/ProgressBar.jsx';
import Rosette from '../../components/Rosette.jsx';
import { describeBudget, getSpentPercent } from '../../utils/budgetStatus.js';
import { formatMoney } from '../../utils/format.js';

const BAR_COLORS = { ok: 'bg-sky-300', near: 'bg-gold', over: 'bg-partner' };

// Thẻ tổng ở đầu trang: cộng các danh mục có hạn mức
export default function BudgetSummary({ budgets, isLoading }) {
  let available = 0;
  let spent = 0;
  let overCount = 0;
  for (const budget of budgets) {
    available += budget.available;
    spent += budget.spent;
    if (budget.spent > budget.available) overCount += 1;
  }

  // Đang tải hoặc chưa đặt hạn mức nào thì 0đ / 0đ không có nghĩa là đã hết
  const isEmpty = budgets.length === 0;
  const level = isEmpty ? 'ok' : describeBudget({ available, spent }).level;
  const percent = isEmpty ? 0 : getSpentPercent({ available, spent });

  return (
    <section
      aria-label="Tổng ngân sách"
      className="relative isolate shrink-0 animate-rise overflow-hidden rounded-3xl bg-ink px-4 py-3 text-center text-white shadow-lg shadow-ink/20 tall:py-5"
    >
      <div aria-hidden="true" className="absolute inset-0 -z-10 overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_0%_0%,#0b5c8a_0%,transparent_60%)]" />
        <div className="absolute inset-0 flex items-center justify-center text-sky-300/25">
          <Rosette className="w-96" />
        </div>
      </div>

      {/* Ba cột rộng bằng nhau, để chữ đứng yên khi số thật về. Số cực dài thì tự xuống hàng */}
      <div className="flex flex-wrap gap-x-2 gap-y-1">
        <Figure label="Được tiêu" amount={available} isLoading={isLoading} />
        <Figure label="Đã chi" amount={spent} isLoading={isLoading} />
        <Figure label="Còn lại" amount={available - spent} isLoading={isLoading} />
      </div>
      {/* Luôn có thanh, kể cả khi trống, để thẻ không cao thêm và đẩy danh sách xuống */}
      <ProgressBar
        percent={percent}
        color={BAR_COLORS[level]}
        track="bg-white/20"
        className="mx-auto mt-2 h-1.5 max-w-md tall:mt-3"
      />
      <p
        className={`mt-2 text-sm text-balance text-white/80 max-sm:tall:min-h-10 ${isLoading ? 'invisible' : 'animate-appear'}`}
      >
        {describeTotal(budgets.length, overCount, available - spent)}
      </p>
    </section>
  );
}

function describeTotal(count, overCount, left) {
  if (count === 0) return 'Chạm vào một danh mục để đặt hạn mức';
  if (overCount === 0) return `${count} danh mục có hạn mức, chưa có mục nào vượt`;
  if (left < 0) return `${overCount} danh mục đã vượt. Phần vượt sẽ trừ vào tháng sau`;
  return `${overCount} danh mục đã vượt. Hãy bớt chi ở mục khác, phần vượt sẽ trừ vào tháng sau`;
}

function Figure({ label, amount, isLoading }) {
  return (
    <div className="flex-1 whitespace-nowrap">
      <p className="text-sm text-white/80">{label}</p>
      {/* key đổi theo số để hiệu ứng chạy lại mỗi lần số thay đổi */}
      <p
        key={isLoading ? 'loading' : amount}
        className={`font-semibold tabular-nums sm:text-xl ${isLoading ? 'invisible' : 'animate-appear'}`}
      >
        {formatMoney(amount)}
      </p>
    </div>
  );
}
