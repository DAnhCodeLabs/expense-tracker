export function Logo() {
  return (
    <div className="flex animate-rise items-center gap-3 font-semibold">
      <span aria-hidden="true" className="flex">
        <span className="size-6 rounded-full bg-sky-400" />
        <span className="-ml-3 size-6 rounded-full bg-partner/85" />
      </span>
      Quản lý chi tiêu
    </div>
  );
}

// Hoa văn vân lưới như trên tiền giấy: nhiều hình elip xoay quanh một tâm
export function Rosette({ className }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="-100 -100 200 200"
      className={`shrink-0 animate-turn will-change-transform ${className}`}
      fill="none"
      stroke="currentColor"
      strokeWidth="0.3"
    >
      {Array.from({ length: 30 }, (_, index) => (
        <ellipse key={index} rx="98" ry="44" transform={`rotate(${index * 6})`} />
      ))}
    </svg>
  );
}
