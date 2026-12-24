import { Link } from 'react-router-dom';
import { CategoryIcon } from './CategoryIcon.jsx';
import ProgressBar from './ProgressBar.jsx';
import { formatMoney } from '../utils/format.js';
import { stagger } from '../utils/transition.js';

const MAX_ROWS = 6;

// Các danh mục đã chi trong tháng, nhiều nhất ở trên
export default function CategorySpending({ month, isReadOnly = false }) {
  if (month.categories.length === 0) {
    return (
      <div className="m-auto py-6 text-center">
        <p className="mb-1 text-ink/70">Tháng này chưa có khoản chi</p>
        {!isReadOnly && (
          <Link to="/transactions" className="font-semibold">
            Ghi khoản mới
          </Link>
        )}
      </div>
    );
  }

  return (
    <ul className="space-y-3 pt-1">
      {groupSmallCategories(month.categories).map((category, index) => {
        const percent = (category.total / month.expense) * 100;
        return (
          // data-slide: dòng tự trượt tới thứ hạng mới khi đổi tháng (xem transition.js)
          <li
            key={category.id}
            data-slide={category.id}
            className="flex animate-rise items-center gap-3"
            style={{ animationDelay: stagger(index) }}
          >
            <CategoryIcon icon={category.icon} type="expense" className="size-9 shrink-0" />
            <div className="min-w-0 flex-1">
              <p className="flex flex-wrap justify-between gap-x-3 text-sm">
                <span className="max-w-full truncate font-semibold">{category.name}</span>
                <span className="tabular-nums">
                  {formatMoney(category.total)}{' '}
                  <span className="inline-block w-9 text-right text-ink/70">{formatPercent(percent)}</span>
                </span>
              </p>
              <ProgressBar
                percent={percent}
                color="bg-note"
                track="bg-ink/10"
                className="mt-1 h-1.5"
                delay={stagger(index)}
              />
            </div>
          </li>
        );
      })}
    </ul>
  );
}

// Quá nhiều danh mục thì gộp những mục nhỏ nhất thành một dòng, để khung luôn gọn
function groupSmallCategories(categories) {
  if (categories.length <= MAX_ROWS) return categories;

  const biggest = categories.slice(0, MAX_ROWS - 1);
  const others = categories.slice(MAX_ROWS - 1);
  const total = others.reduce((sum, category) => sum + category.total, 0);
  return [...biggest, { id: 'others', name: `${others.length} mục khác`, icon: 'other', total }];
}

function formatPercent(percent) {
  if (percent < 1) return '<1%';
  return `${Math.round(percent)}%`;
}
