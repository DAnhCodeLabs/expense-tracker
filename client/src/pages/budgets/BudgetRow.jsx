import { CategoryIcon } from '../../components/CategoryIcon.jsx';
import ProgressBar from '../../components/ProgressBar.jsx';
import { describeBudget, describeCarried, getSpentPercent } from '../../utils/budgetStatus.js';
import { formatMoney } from '../../utils/format.js';
import { stagger } from '../../utils/transition.js';

const BAR_COLORS = { ok: 'bg-note', near: 'bg-gold', over: 'bg-red-600' };
const TEXT_COLORS = {
  ok: 'text-ink/70',
  near: 'font-semibold text-gold-dark',
  over: 'font-semibold text-red-700',
};

// Danh mục đã đặt hạn mức: số đã chi, thanh tiến độ và tình trạng
export function LimitedRow({ budget, category, index, isReadOnly, onClick }) {
  const { available, spent, carried } = budget;
  const { level, text } = describeBudget(budget);

  return (
    <Row category={category} index={index} isReadOnly={isReadOnly} onClick={onClick}>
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
          percent={getSpentPercent(budget)}
          color={BAR_COLORS[level]}
          track="bg-ink/10"
          className="my-1.5 h-2"
          delay={stagger(index)}
        />
        <span className="flex flex-wrap justify-between gap-x-3 text-sm">
          {/* Hết hoặc vượt thì rung nhẹ một lần, sau khi thanh đã chạy xong */}
          <span
            key={level}
            className={`${TEXT_COLORS[level]} ${level === 'over' ? 'animate-shake' : ''}`}
            style={{ animationDelay: '1000ms' }}
          >
            {text}
          </span>
          <span className="text-ink/70">{describeCarried(carried)}</span>
        </span>
      </span>
    </Row>
  );
}

// Danh mục chưa đặt hạn mức
export function UnlimitedRow({ budget, category, index, isReadOnly, onClick }) {
  return (
    <Row category={category} index={index} isReadOnly={isReadOnly} onClick={onClick}>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-semibold">{category.name}</span>
        {budget.spent > 0 && (
          <span className="block text-sm text-ink/70">Đã chi {formatMoney(budget.spent)}</span>
        )}
      </span>
      {!isReadOnly && (
        <span className="shrink-0 text-sm font-semibold text-note transition-transform duration-300 group-hover:-translate-x-1">
          Đặt hạn mức
        </span>
      )}
    </Row>
  );
}

// Phần giống nhau của hai loại dòng. data-slide để dòng tự trượt khi đổi nhóm (xem transition.js)
function Row({ category, index, isReadOnly, onClick, children }) {
  return (
    <li
      data-slide={category.id}
      className="animate-rise"
      style={{ animationDelay: stagger(index) }}
    >
      <button
        type="button"
        disabled={isReadOnly}
        onClick={onClick}
        className="group flex w-full enabled:cursor-pointer items-center gap-3 px-4 py-3 text-left transition enabled:hover:bg-paper focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-note sm:gap-4 sm:px-6"
      >
        <CategoryIcon
          icon={category.icon}
          type="expense"
          className="size-11 shrink-0 text-xl duration-300 group-hover:scale-110"
        />
        {children}
      </button>
    </li>
  );
}
