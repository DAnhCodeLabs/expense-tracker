import Rosette from '../../components/Rosette.jsx';
import { formatMoney } from '../../utils/format.js';
import ProgressBar from '../../components/ProgressBar.jsx';

// Tổng kết tháng, trông như một tờ tiền. Đang tải thì chừa sẵn chỗ cho số
export default function MonthCard({ income = 0, expense = 0, isLoading }) {
  const percent = income ? Math.round((expense / income) * 100) : 0;
  const isOver = expense > income;

  return (
    <section
      aria-label="Tổng kết tháng"
      className="@container relative isolate shrink-0 animate-rise overflow-hidden rounded-3xl bg-ink px-4 py-3 text-center text-white shadow-lg shadow-ink/20 tall:py-5"
    >
      <div aria-hidden="true" className="absolute inset-0 -z-10">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_0%_0%,#0b5c8a_0%,transparent_60%)]" />
        <div className="absolute inset-0 flex items-center justify-center text-sky-300/25">
          <Rosette className="w-96" />
        </div>
      </div>

      {/* Thẻ hẹp: số còn lại ở hàng trên, thu và chi ở dưới, số quá dài thì tự xuống hàng.
          Thẻ rộng: ba số một hàng */}
      <div className="flex flex-wrap items-center justify-evenly gap-x-4 @xl:grid @xl:grid-cols-[1fr_auto_1fr]">
        <Figure key={`thu-${income}`} label="Thu" amount={income} isLoading={isLoading} />
        <div className="order-first basis-full @xl:order-none">
          <p className="text-sm text-white/80">Còn lại</p>
          <p
            key={isLoading ? 'loading' : income - expense}
            className={`text-2xl leading-tight font-semibold tabular-nums @xl:text-3xl ${isLoading ? 'invisible' : 'animate-appear'}`}
          >
            {formatMoney(income - expense)}
          </p>
        </div>
        <Figure key={`chi-${expense}`} label="Chi" amount={expense} isLoading={isLoading} />
      </div>

      <ProgressBar
        percent={isOver ? 100 : percent}
        color={isOver ? 'bg-partner' : 'bg-sky-300'}
        track="bg-white/20"
        className="mx-auto mt-2 h-1.5 max-w-md tall:mt-4"
      />
      <p
        className={`mt-1.5 hidden text-sm text-white/80 tall:block @xl:block ${isLoading ? 'invisible' : 'animate-appear'}`}
      >
        {describe(income, expense, percent)}
      </p>
    </section>
  );
}

function describe(income, expense, percent) {
  if (!income && !expense) return 'Chưa có khoản nào';
  if (!income) return 'Tháng này chưa có khoản thu';
  if (expense > income) return `Chi vượt thu ${formatMoney(expense - income)}`;
  return `Đã chi ${percent}% số tiền thu vào`;
}

// Màn hình hẹp: chữ và số nằm cùng một hàng, số dài ra sẽ đẩy chữ, nên cả hai cùng hiện một lúc
function Figure({ label, amount, isLoading }) {
  return (
    <div
      className={`flex items-baseline justify-center gap-x-1.5 @xl:flex-col @xl:items-center ${isLoading ? 'invisible' : 'animate-appear'}`}
    >
      <p className="text-sm text-white/80">{label}</p>
      <p className="text-sm font-semibold tabular-nums @xl:text-lg">{formatMoney(amount)}</p>
    </div>
  );
}
