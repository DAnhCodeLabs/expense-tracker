import { stagger } from '../utils/transition.js';

// Khung trắng có tiêu đề. order: thứ tự hiện ra khi mở trang
export default function Panel({ title, order, children }) {
  return (
    <section
      aria-label={title}
      className="flex min-w-0 animate-rise flex-col rounded-3xl bg-white p-4 shadow-sm ring-1 ring-ink/5 sm:px-5"
      style={{ animationDelay: stagger(order * 2) }}
    >
      <h2 className="mb-2 font-semibold">{title}</h2>
      {children}
    </section>
  );
}
