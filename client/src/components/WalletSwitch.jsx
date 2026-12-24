const OPTIONS = [
  { type: 'personal', label: 'Cá nhân' },
  { type: 'couple', label: 'Chúng mình' },
];

// Chuyển giữa ví cá nhân và ví đôi. Nền trắng trượt tới ví đang xem
export default function WalletSwitch({ type, onChange }) {
  return (
    <div role="group" aria-label="Chọn ví" className="relative grid shrink-0 grid-cols-2 rounded-full bg-white/10 p-1 text-sm md:-mx-2">
      <span
        aria-hidden="true"
        className={`absolute inset-y-1 left-1 w-[calc(50%-0.25rem)] rounded-full bg-white transition-transform duration-300 ${type === 'couple' ? 'translate-x-full' : ''}`}
      />
      {OPTIONS.map((option) => (
        <button
          key={option.type}
          type="button"
          aria-pressed={type === option.type}
          onClick={() => onChange(option.type)}
          className={`relative cursor-pointer rounded-full px-2 py-1.5 font-semibold whitespace-nowrap transition-colors duration-300 focus-visible:outline-2 focus-visible:outline-white ${type === option.type ? 'text-ink' : 'text-white/80 hover:text-white'}`}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
