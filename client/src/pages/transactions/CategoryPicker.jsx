import { CategoryIcon } from '../../components/CategoryIcon.jsx';

// value và onChange do Form.Item truyền vào
export default function CategoryPicker({ categories, value, onChange }) {
  return (
    <div
      role="radiogroup"
      aria-label="Danh mục"
      className="grid max-h-44 grid-cols-4 gap-1 overflow-y-auto"
    >
      {categories.map((category, index) => (
        <label
          key={category.id}
          className="min-w-0 animate-pop cursor-pointer"
          style={{ animationDelay: `${index * 30}ms` }}
        >
          <input
            type="radio"
            name="category"
            checked={value === category.id}
            onChange={() => onChange(category.id)}
            className="peer sr-only"
          />
          <span className="flex flex-col items-center gap-1 rounded-2xl border-2 border-transparent py-1.5 text-sm transition peer-checked:border-note peer-checked:bg-note/5 peer-focus-visible:outline-2 peer-focus-visible:outline-note hover:bg-paper">
            <CategoryIcon icon={category.icon} type={category.type} className="size-10 text-xl" />
            <span className="w-full truncate px-1 text-center">{category.name}</span>
          </span>
        </label>
      ))}
    </div>
  );
}
