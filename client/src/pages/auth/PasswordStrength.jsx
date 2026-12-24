const LEVELS = [
  { text: 'Ít nhất 8 ký tự', color: '' },
  { text: 'Mật khẩu yếu', color: 'bg-red-500' },
  { text: 'Mật khẩu khá', color: 'bg-gold' },
  { text: 'Mật khẩu mạnh', color: 'bg-emerald-600' },
];

// Ba vạch và dòng chữ cho biết mật khẩu mạnh hay yếu. Đặt trong extra của Form.Item
export default function PasswordStrength({ password }) {
  const level = getStrength(password);

  return (
    <>
      <div aria-hidden="true" className="mt-1.5 grid grid-cols-3 gap-1.5">
        {[1, 2, 3].map((step) => (
          <span
            key={step}
            className={`h-1 rounded-full transition-colors duration-300 ${step <= level ? LEVELS[level].color : 'bg-ink/10'}`}
          />
        ))}
      </div>
      {/* Nằm cùng hàng với nhãn "Mật khẩu" để không làm form dài thêm */}
      <p aria-live="polite" className="absolute -top-6.5 right-0 text-sm">
        {LEVELS[level].text}
      </p>
    </>
  );
}

// 0: chưa đủ 8 ký tự. Sau đó cộng điểm khi dài hơn và khi trộn nhiều loại ký tự
function getStrength(password) {
  if (password.length < 8) return 0;
  const hasLetter = /\p{L}/u.test(password);
  const hasOther = /[^\p{L}]/u.test(password); // số, dấu câu, khoảng trắng...

  let strength = 1;
  if (password.length >= 12) strength += 1;
  if (hasLetter && hasOther) strength += 1;
  return strength;
}
