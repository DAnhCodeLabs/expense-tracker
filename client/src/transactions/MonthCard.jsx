import { Rosette } from '../Brand.jsx';
import { formatMoney } from '../format.js';

// Tổng kết tháng, trông như một tờ tiền. Chưa có số liệu thì hiện 0đ
export default function MonthCard({ income = 0, expense = 0 }) {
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
        <Figure label="Thu" amount={income} />
        <div className="order-first basis-full @xl:order-none">
          <p className="text-sm text-white/80">Còn lại</p>
          <p
            key={income - expense}
            className="animate-rise text-2xl leading-tight font-semibold tabular-nums @xl:text-3xl"
          >
            {formatMoney(income - expense)}
          </p>
        </div>
        <Figure label="Chi" amount={expense} />
      </div>

      <div aria-hidden="true" className="mx-auto mt-2 h-1.5 max-w-md overflow-hidden rounded-full bg-white/20 tall:mt-4">
        <div
          key={percent}
          className={`h-full origin-left animate-fill rounded-full ${isOver ? 'bg-partner' : 'bg-sky-300'}`}
          style={{ width: `${isOver ? 100 : percent}%` }}
        />
      </div>
      <p className="mt-1.5 hidden text-sm text-white/80 tall:block @xl:block">{describe(income, expense, percent)}</p>
    </section>
  );
}

function describe(income, expense, percent) {
  if (!income && !expense) return 'Chưa có khoản nào';
  if (!income) return 'Tháng này chưa có khoản thu';
  if (expense > income) return `Chi vượt thu ${formatMoney(expense - income)}`;
  return `Đã chi ${percent}% số tiền thu vào`;
}

function Figure({ label, amount }) {
  return (
    <div className="flex items-baseline justify-center gap-x-1.5 @xl:flex-col @xl:items-center">
      <p className="text-sm text-white/80">{label}</p>
      <p key={amount} className="animate-rise text-sm font-semibold tabular-nums @xl:text-lg">
        {formatMoney(amount)}
      </p>
    </div>
  );
}
