import { useEffect, useState } from 'react';
import { Segmented } from 'antd';
import { BellFilled, HeartFilled } from '@ant-design/icons';
import Logo from '../../components/Logo.jsx';
import Rosette from '../../components/Rosette.jsx';
import { formatMoney } from '../../utils/format.js';

const DAYS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];

// Số liệu minh họa, đơn vị nghìn đồng, mỗi số là một ngày trong tuần
const WALLETS = {
  personal: {
    title: 'Bạn đã chi tuần này',
    series: [
      { name: 'Ăn uống', color: 'bg-note', days: [60, 85, 70, 95, 80, 150, 100] },
      { name: 'Khoản khác', color: 'bg-gold', days: [60, 0, 140, 0, 100, 180, 120] },
    ],
    notice: {
      icon: <BellFilled className="text-gold" />,
      title: 'Ăn uống sắp chạm ngân sách',
      text: 'Đã dùng 82% của tháng này',
    },
  },
  couple: {
    title: 'Hai bạn đã chi tuần này',
    series: [
      { name: 'An trả', color: 'bg-note', days: [0, 150, 0, 320, 0, 240, 0] },
      { name: 'Bình trả', color: 'bg-partner', days: [90, 0, 60, 0, 180, 0, 0] },
    ],
    notice: {
      icon: <HeartFilled className="text-partner" />,
      title: 'Bình cần gửi An 190.000đ',
      text: 'Để hai bạn chia đôi khoản chung',
    },
  },
};

const OPTIONS = [
  { value: 'personal', label: 'Cá nhân' },
  { value: 'couple', label: 'Chúng mình' },
];

const sum = (numbers) => numbers.reduce((total, number) => total + number, 0);

// Bản xem trước của ứng dụng, tự chuyển qua lại giữa ví cá nhân và ví đôi
export default function Showcase() {
  const [wallet, setWallet] = useState('personal');
  const [auto, setAuto] = useState(
    () => !window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  );

  useEffect(() => {
    if (!auto) return;
    const timer = setInterval(
      () => setWallet((current) => (current === 'personal' ? 'couple' : 'personal')),
      6000,
    );
    return () => clearInterval(timer);
  }, [auto]);

  function choose(value) {
    setAuto(false);
    setWallet(value);
  }

  const { title, series, notice } = WALLETS[wallet];
  const total = sum(series.flatMap((item) => item.days));

  return (
    <aside className="relative isolate flex grow flex-col items-center justify-between overflow-hidden px-6 py-4 text-center text-white md:py-6">
      <Backdrop isCouple={wallet === 'couple'} />

      <Logo />

      <div className="my-auto w-full max-w-md">
        <p className="hidden animate-rise text-xl leading-tight font-semibold text-balance roomy:block md:block md:text-2xl md:leading-tight lg:tall:text-4xl lg:tall:leading-tight">
          Tiền của mình, và tiền của chúng mình
        </p>
        <p className="mt-3 hidden animate-rise text-balance text-white/80 [animation-delay:80ms] md:tall:block">
          Ghi chi tiêu một mình. Khi có đôi, mở thêm ví chung và để ứng dụng tính ai cần gửi ai.
        </p>

        <section
          aria-label="Bản xem trước với số liệu minh họa"
          className="mt-4 hidden animate-rise [animation-delay:160ms] tall:block md:block"
        >
          <div className="hidden rounded-3xl bg-white p-5 text-left text-ink shadow-2xl md:block lg:p-6">
            <Segmented block options={OPTIONS} value={wallet} onChange={choose} />
            <div key={wallet} className="mt-4 animate-rise">
              <p className="text-sm text-ink/70">{title}</p>
              <p className="text-3xl font-semibold">{formatMoney(total * 1000)}</p>
            </div>
            <WeekChart series={series} />
            <Legend series={series} />
          </div>
          <Notice key={wallet} {...notice} />
        </section>
      </div>

      <p className="hidden text-sm text-white/70 md:block">Số liệu trong hình là ví dụ.</p>
    </aside>
  );
}

function WeekChart({ series }) {
  const highest = Math.max(...DAYS.map((_, day) => sum(series.map((item) => item.days[day]))));

  return (
    <div aria-hidden="true" className="mt-4 grid grid-cols-7 gap-2 lg:gap-3">
      {DAYS.map((label, day) => (
        <div key={label} className="text-center text-xs text-ink/70">
          <div
            className="flex h-16 origin-bottom tall:h-24 animate-grow flex-col justify-end gap-0.5"
            style={{ animationDelay: `${300 + day * 60}ms` }}
          >
            {/* Phần trên của cột là nhóm thứ hai, phần dưới là nhóm thứ nhất */}
            {[...series].reverse().map((item, index) => (
              <div
                key={index}
                className={`rounded-sm transition-[height,background-color] duration-700 ${item.color}`}
                style={{ height: `${(item.days[day] / highest) * 100}%` }}
              />
            ))}
          </div>
          <p className="mt-2">{label}</p>
        </div>
      ))}
    </div>
  );
}

function Legend({ series }) {
  return (
    <ul className="mt-4 grid grid-cols-2 gap-3 border-t border-ink/10 pt-3">
      {series.map((item) => (
        <li key={item.name} className="animate-rise">
          <p className="flex items-center gap-2 text-sm text-ink/70">
            <span className={`size-2.5 rounded-full ${item.color}`} />
            {item.name}
          </p>
          <p className="font-semibold">{formatMoney(sum(item.days) * 1000)}</p>
        </li>
      ))}
    </ul>
  );
}

function Notice({ icon, title, text }) {
  return (
    <div className="flex animate-rise justify-center [animation-delay:350ms] md:-mt-4">
      <div className="flex animate-float items-center gap-3 rounded-2xl bg-white py-2.5 pr-5 pl-4 text-left text-ink shadow-xl ring-1 ring-ink/5">
        <span className="text-xl">{icon}</span>
        <div>
          <p className="font-semibold">{title}</p>
          <p className="text-sm text-ink/70">{text}</p>
        </div>
      </div>
    </div>
  );
}

// Nền hoa văn vân lưới như trên tiền giấy. Có đôi thì hoa văn thứ hai lồng vào
function Backdrop({ isCouple }) {
  return (
    <div aria-hidden="true" className="absolute inset-0 -z-10">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_15%_10%,#0b5c8a_0%,transparent_55%)]" />
      <div
        className={`absolute inset-0 bg-[radial-gradient(circle_at_90%_95%,#8a3359_0%,transparent_50%)] transition-opacity duration-1000 ${isCouple ? '' : 'opacity-0'}`}
      />
      <MovingRosette className={`text-sky-300/30 ${isCouple ? '-translate-x-1/4' : ''}`} />
      <MovingRosette
        className={`text-pink-300/35 ${isCouple ? 'translate-x-1/4' : 'translate-x-full opacity-0'}`}
      />
    </div>
  );
}

function MovingRosette({ className }) {
  return (
    <div
      className={`absolute inset-0 flex items-center justify-center transition duration-1000 ease-in-out ${className}`}
    >
      <Rosette className="w-96 md:w-[36rem] lg:w-[44rem]" />
    </div>
  );
}
