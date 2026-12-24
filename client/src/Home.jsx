export default function Home({ user }) {
  return (
    <div className="flex h-full animate-rise flex-col items-center justify-center gap-3 px-6 text-center">
      <title>Tổng quan | Quản lý chi tiêu</title>
      <h1 className="text-3xl font-semibold text-balance">Chào {user.name}!</h1>
      <p className="text-ink/70">Ví cá nhân của bạn đã sẵn sàng.</p>
    </div>
  );
}
