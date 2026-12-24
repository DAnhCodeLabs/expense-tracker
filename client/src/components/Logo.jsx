export default function Logo() {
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
