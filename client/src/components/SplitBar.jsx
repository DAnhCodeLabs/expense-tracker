// Thanh hai màu: xanh là phần mình đã trả, hồng là phần người kia đã trả
export default function SplitBar({ mine, partner, className = '' }) {
  const total = mine + partner;
  const percent = total > 0 ? (mine / total) * 100 : 0;
  return (
    <span aria-hidden="true" className={`relative block overflow-hidden rounded-full transition-colors ${total > 0 ? 'bg-partner' : 'bg-current/15'} ${className}`}>
      {/* Viền phải trắng tách hai màu. Trượt thay vì đổi chiều rộng để điện thoại chạy mượt */}
      <span
        className="absolute inset-0 border-r-2 border-white bg-note transition-transform duration-700"
        style={{ transform: `translateX(${percent - 100}%)` }}
      />
    </span>
  );
}
