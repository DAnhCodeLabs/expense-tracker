// Thanh tiến độ: chạy từ trái sang khi mới hiện, sau đó trượt tới mức mới.
// Trượt cả thanh thay vì đổi chiều rộng, để điện thoại không phải tính lại bố cục.
// Hai chuyển động nằm ở hai lớp: chung một lớp thì số đổi giữa chừng sẽ làm thanh nhảy
export default function ProgressBar({ percent, color, track, className = '', delay = '0ms' }) {
  return (
    <span aria-hidden="true" className={`block overflow-hidden rounded-full ${track} ${className}`}>
      <span className="block h-full animate-fill" style={{ animationDelay: delay }}>
        <span
          className={`block h-full rounded-full transition duration-700 ${color}`}
          style={{ transform: `translateX(${percent - 100}%)` }}
        />
      </span>
    </span>
  );
}
