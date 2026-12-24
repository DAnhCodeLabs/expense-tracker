import Rosette from './Rosette.jsx';

// Thẻ nền tối có hoa văn như tờ tiền, dùng cho phần tổng ở đầu trang
export default function BanknoteCard({ label, className = '', children }) {
  return (
    <section
      aria-label={label}
      className={`relative isolate shrink-0 animate-rise overflow-hidden rounded-3xl bg-ink px-4 py-3 text-center text-white shadow-lg shadow-ink/20 tall:py-5 ${className}`}
    >
      <div aria-hidden="true" className="absolute inset-0 -z-10 overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_0%_0%,#0b5c8a_0%,transparent_60%)]" />
        <div className="absolute inset-0 flex items-center justify-center text-sky-300/25">
          <Rosette className="w-96" />
        </div>
      </div>
      {children}
    </section>
  );
}
