import { useLayoutEffect, useRef } from 'react';
import { formatMoney } from '../utils/format.js';
import { isMotionOff } from '../utils/transition.js';

const DURATION = 700;

// Số tiền chạy dần từ số cũ tới số mới
export default function AnimatedMoney({ amount }) {
  const textRef = useRef(null);
  // Số đang hiện trên màn hình
  const shownRef = useRef(0);

  // useLayoutEffect: khi rời trang thì dừng ngay. Dùng useEffect sẽ dừng trễ một nhịp,
  // lúc đó phần tử đã bị gỡ mà hiệu ứng vẫn vẽ tiếp nên gây lỗi
  useLayoutEffect(() => {
    const from = shownRef.current;
    const startTime = performance.now();
    let frame;

    function show(value) {
      shownRef.current = value;
      textRef.current.textContent = formatMoney(value);
    }

    // Trình duyệt gọi hàm này trước mỗi lần vẽ màn hình
    function drawFrame(now) {
      const progress = Math.min(1, Math.max(0, (now - startTime) / DURATION));
      const eased = 1 - (1 - progress) ** 3; // nhanh lúc đầu, chậm dần về cuối
      show(Math.round(from + (amount - from) * eased));
      if (progress < 1) frame = requestAnimationFrame(drawFrame);
    }

    if (isMotionOff()) show(amount);
    else frame = requestAnimationFrame(drawFrame);
    return () => cancelAnimationFrame(frame);
  }, [amount]);

  return (
    <span className="relative inline-block whitespace-nowrap tabular-nums">
      {/* Số thật nằm sẵn bên dưới để giữ chỗ, nhờ vậy chữ xung quanh không bị xê dịch */}
      <span className="opacity-0">{formatMoney(amount)}</span>
      <span ref={textRef} aria-hidden="true" className="absolute inset-0" />
    </span>
  );
}
