// isCompact: trên điện thoại chỉ hiện biểu tượng, nhường chỗ cho nút chuyển ví
export default function Logo({ isCompact = false }) {
  return (
    <div className="flex animate-rise items-center gap-3 font-semibold">
      <span aria-hidden="true" className="flex">
        <span className="size-6 rounded-full bg-sky-400" />
        <span className="-ml-3 size-6 rounded-full bg-partner/85" />
      </span>
      <span className={isCompact ? 'max-md:sr-only' : ''}>Quản lý chi tiêu</span>
    </div>
  );
}
