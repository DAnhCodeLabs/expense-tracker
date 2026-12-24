import { useEffect, useState } from 'react';
import dayjs from 'dayjs';
import { Button, Result, Skeleton } from 'antd';
import { api, loadCategories } from '../../utils/api.js';
import Rosette from '../../components/Rosette.jsx';
import { CategoryIcon } from '../../components/CategoryIcon.jsx';
import { formatMoney } from '../../utils/format.js';
import MonthPicker from '../../components/MonthPicker.jsx';
import ProgressBar from '../../components/ProgressBar.jsx';
import { stagger, withTransition } from '../../utils/transition.js';
import BudgetForm from './BudgetForm.jsx';
import { describeBudget, describeCarried } from '../../utils/budgetStatus.js';

const sum = (items, key) => items.reduce((total, item) => total + item[key], 0);

export default function Budgets() {
  // { walletId, categories }, undefined khi chưa tải xong
  const [wallet, setWallet] = useState();
  const [month, setMonth] = useState(() => dayjs().startOf('month'));
  // { month, items }, undefined khi đang tải lần đầu
  const [data, setData] = useState();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  // Tăng lên để tải lại
  const [version, setVersion] = useState(0);
  // key tăng mỗi lần mở để form luôn mới, không lẫn giá trị của lần trước
  const [form, setForm] = useState({ key: 0, open: false, budget: {}, category: {} });
  const monthText = month.format('YYYY-MM');

  useEffect(() => {
    // Khi người dùng đổi tháng liên tiếp, chỉ nhận kết quả của lần cuối
    let isLatest = true;
    async function load() {
      setLoading(true);
      setError('');
      try {
        const current = wallet ?? (await loadCategories());
        const result = await api(`/budgets?walletId=${current.walletId}&month=${monthText}`);
        if (!isLatest) return;
        setWallet(current);
        const show = () => setData({ month: monthText, items: result });
        // Vừa đặt hay bỏ hạn mức: dòng đó trượt tới chỗ mới. Đổi tháng: cả danh sách hiện lại từ đầu
        if (data?.month === monthText) withTransition(show);
        else show();
      } catch (err) {
        if (isLatest) setError(err.message);
      } finally {
        if (isLatest) setLoading(false);
      }
    }
    load();
    return () => {
      isLatest = false;
    };
  }, [monthText, version]);

  function closeForm() {
    setForm((current) => ({ ...current, open: false }));
  }

  function handleSaved() {
    closeForm();
    setVersion((current) => current + 1);
  }

  const rows = (data?.items ?? [])
    .map((budget) => ({
      budget,
      category: wallet.categories.find((item) => item.id === budget.categoryId),
      onOpen: (category) => setForm(({ key }) => ({ key: key + 1, open: true, budget, category })),
    }))
    // Danh mục vừa được tạo ở nơi khác sau khi trang này đã tải
    .filter(({ category }) => category);
  const limited = rows.filter(({ budget }) => budget.limit);
  // Danh mục đang ẩn không đặt được hạn mức mới nên không cần hiện
  const unlimited = rows.filter(({ budget, category }) => !budget.limit && !category.hidden);

  return (
    <div className="mx-auto flex h-full max-w-4xl flex-col gap-3 px-3 pt-3 sm:px-8 tall:gap-4 tall:pt-6">
      <title>Ngân sách | Quản lý chi tiêu</title>

      <header className="flex shrink-0 flex-col items-center gap-1">
        <h1 className="sr-only tall:not-sr-only tall:text-2xl tall:font-semibold md:tall:text-3xl">
          Ngân sách
        </h1>
        <MonthPicker month={month} onChange={setMonth} ahead={1} />
      </header>

      <Summary isLoading={!data && !error} budgets={limited.map(({ budget }) => budget)} />

      {/* Chỉ phần này cuộn khi có nhiều danh mục */}
      <section
        aria-label="Danh sách ngân sách"
        aria-busy={loading}
        className="min-h-0 flex-1 overflow-y-auto rounded-t-3xl bg-white pb-4 shadow-sm ring-1 ring-ink/5"
      >
        {error ? (
          <Result
            status="warning"
            title={error}
            extra={<Button onClick={() => setVersion((current) => current + 1)}>Tải lại</Button>}
          />
        ) : !data ? (
          <div className="animate-late space-y-5 p-6">
            {[1, 2, 3, 4].map((row) => (
              <Skeleton key={row} active avatar={{ shape: 'square' }} title={false} paragraph={{ rows: 2 }} />
            ))}
          </div>
        ) : (
          <div
            key={data.month}
            className={`transition-opacity duration-300 ${loading ? 'pointer-events-none opacity-50' : ''}`}
          >
            {limited.length > 0 && (
              <ul aria-label="Đã đặt hạn mức">
                {limited.map((row, index) => (
                  <LimitedRow key={row.category.id} index={index} {...row} />
                ))}
              </ul>
            )}
            {unlimited.length > 0 && (
              <>
                <h2 className="animate-rise px-4 pt-4 pb-2 text-sm text-ink/70 sm:px-6">Chưa đặt hạn mức</h2>
                <ul aria-label="Chưa đặt hạn mức">
                  {unlimited.map((row, index) => (
                    <UnlimitedRow key={row.category.id} index={limited.length + index} {...row} />
                  ))}
                </ul>
              </>
            )}
          </div>
        )}
      </section>

      <BudgetForm
        key={form.key}
        open={form.open}
        budget={form.budget}
        category={form.category}
        month={month}
        onClose={closeForm}
        onSaved={handleSaved}
      />
    </div>
  );
}

const SUMMARY_BARS = { ok: 'bg-sky-300', near: 'bg-gold', over: 'bg-partner' };

// Cộng các danh mục có hạn mức
function Summary({ budgets, isLoading }) {
  const available = sum(budgets, 'available');
  const spent = sum(budgets, 'spent');
  const overCount = budgets.filter((budget) => budget.spent > budget.available).length;
  // Đang tải hoặc chưa đặt hạn mức nào thì 0đ / 0đ không có nghĩa là đã hết
  const level = budgets.length ? describeBudget({ available, spent }).level : 'ok';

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
        percent={budgets.length ? percentOf({ available, spent }) : 0}
        color={SUMMARY_BARS[level]}
        track="bg-white/20"
        className="mx-auto mt-2 h-1.5 max-w-md tall:mt-3"
      />
      <p
        className={`mt-2 text-sm text-balance text-white/80 max-sm:tall:min-h-10 ${isLoading ? 'invisible' : 'animate-appear'}`}
      >
        {describe(budgets.length, overCount, available - spent)}
      </p>
    </section>
  );
}

function describe(count, overCount, left) {
  if (!count) return 'Chạm vào một danh mục để đặt hạn mức';
  if (!overCount) return `${count} danh mục có hạn mức, chưa có mục nào vượt`;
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

// Phần trăm đã chi, để vẽ thanh. Tháng trước vượt quá nhiều thì available có thể bằng 0 hoặc âm: thanh đầy
const percentOf = ({ available, spent }) =>
  available > 0 ? Math.min(100, (spent / available) * 100) : 100;

const ROW =
  'group flex w-full cursor-pointer items-center gap-3 px-4 py-3 text-left transition hover:bg-paper focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-note sm:gap-4 sm:px-6';

const LEVELS = {
  ok: { bar: 'bg-note', text: 'text-ink/70' },
  near: { bar: 'bg-gold', text: 'font-semibold text-gold-dark' },
  over: { bar: 'bg-red-600', text: 'font-semibold text-red-700' },
};

function RowIcon({ icon }) {
  return (
    <CategoryIcon
      icon={icon}
      type="expense"
      className="size-11 shrink-0 text-xl duration-300 group-hover:scale-110"
    />
  );
}

const rowProps = (category, index) => ({
  'data-slide': category.id,
  className: 'animate-rise',
  style: { animationDelay: stagger(index) },
});

function LimitedRow({ budget, category, index, onOpen }) {
  const { available, spent, carried } = budget;
  const { level, text } = describeBudget(budget);

  return (
    <li {...rowProps(category, index)}>
      <button type="button" onClick={() => onOpen(category)} className={ROW}>
        <RowIcon icon={category.icon} />
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-baseline justify-between gap-x-3">
            <span className="max-w-full truncate font-semibold">
              {category.name}
              {category.hidden && ' (đang ẩn)'}
            </span>
            <span className="text-sm tabular-nums">
              {formatMoney(spent)} / {formatMoney(available)}
            </span>
          </span>
          <ProgressBar
            percent={percentOf(budget)}
            color={LEVELS[level].bar}
            track="bg-ink/10"
            className="my-1.5 h-2"
            delay={stagger(index)}
          />
          <span className="flex flex-wrap justify-between gap-x-3 text-sm">
            {/* Hết hoặc vượt thì rung nhẹ một lần, sau khi thanh đã chạy xong */}
            <span
              key={level}
              className={`${LEVELS[level].text} ${level === 'over' ? 'animate-shake' : ''}`}
              style={{ animationDelay: '1000ms' }}
            >
              {text}
            </span>
            <span className="text-ink/70">{describeCarried(carried)}</span>
          </span>
        </span>
      </button>
    </li>
  );
}

function UnlimitedRow({ budget, category, index, onOpen }) {
  return (
    <li {...rowProps(category, index)}>
      <button type="button" onClick={() => onOpen(category)} className={ROW}>
        <RowIcon icon={category.icon} />
        <span className="min-w-0 flex-1">
          <span className="block truncate font-semibold">{category.name}</span>
          {budget.spent > 0 && (
            <span className="block text-sm text-ink/70">Đã chi {formatMoney(budget.spent)}</span>
          )}
        </span>
        <span className="shrink-0 text-sm font-semibold text-note transition-transform duration-300 group-hover:-translate-x-1">
          Đặt hạn mức
        </span>
      </button>
    </li>
  );
}
