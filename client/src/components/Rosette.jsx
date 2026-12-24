// Hoa văn vân lưới như trên tiền giấy: nhiều hình elip xoay quanh một tâm
export default function Rosette({ className }) {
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
