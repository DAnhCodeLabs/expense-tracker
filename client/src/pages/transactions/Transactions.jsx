import { useEffect, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import dayjs from 'dayjs';
import { App, Button, Result } from 'antd';
import { PlusOutlined } from '@ant-design/icons';
import { api, download, loadCategories } from '../../utils/api.js';
import LoadingRows from '../../components/LoadingRows.jsx';
import MonthPicker from '../../components/MonthPicker.jsx';
import { withTransition } from '../../utils/transition.js';
import CoupleMonthCard from '../couple/CoupleMonthCard.jsx';
import ReadOnlyNotice from '../couple/ReadOnlyNotice.jsx';
import MonthCard from './MonthCard.jsx';
import TransactionFilters from './TransactionFilters.jsx';
import TransactionForm from './TransactionForm.jsx';
import TransactionList from './TransactionList.jsx';

// payer: ai trả, chỉ dùng cho ví đôi
const NO_FILTER = { type: '', payer: '', categoryId: null, q: '' };

export default function Transactions() {
  const { type: walletType, partner, isReadOnly } = useOutletContext();
  const isCouple = walletType === 'couple';
  // { walletId, categories }, undefined khi chưa tải xong
  const [wallet, setWallet] = useState();
  const categories = wallet?.categories;
  const [month, setMonth] = useState(() => dayjs().startOf('month'));
  const [filter, setFilter] = useState(NO_FILTER);
  // undefined: đang tải lần đầu
  const [data, setData] = useState();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  // Tăng lên để tải lại danh sách
  const [version, setVersion] = useState(0);
  // key tăng mỗi lần mở để form luôn mới, không lẫn giá trị của lần trước
  const [form, setForm] = useState({ key: 0, open: false, transaction: {} });
  const { message } = App.useApp();

  const monthText = month.format('YYYY-MM');

  function fetchPage(walletId, page) {
    const params = new URLSearchParams({ walletId, month: monthText, page });
    // Chỉ gửi những bộ lọc đang dùng
    for (const [key, value] of Object.entries(filter)) if (value) params.set(key, value);
    return api(`/transactions?${params}`);
  }

  useEffect(() => {
    // Khi người dùng đổi tháng hoặc bộ lọc liên tiếp, chỉ nhận kết quả của lần cuối
    let isLatest = true;
    async function load() {
      setLoading(true);
      setError('');
      try {
        const current = wallet ?? (await loadCategories(walletType));
        const result = await fetchPage(current.walletId, 1);
        if (!isLatest) return;
        setWallet(current);
        withTransition(() => setData({ ...result, page: 1 }));
      } catch (err) {
        if (isLatest) setError(err.message);
      } finally {
        if (isLatest) setLoading(false);
      }
    }
    load();
    return () => {
      isLatest = false;
    };
  }, [monthText, filter, version]);

  function reload() {
    setVersion((current) => current + 1);
  }

  async function loadMore() {
    const page = data.page + 1;
    try {
      const result = await fetchPage(wallet.walletId, page);
      // Bỏ qua nếu danh sách đã đổi trong lúc chờ
      setData((current) =>
        current === data ? { ...result, page, items: [...data.items, ...result.items] } : current,
      );
    } catch (err) {
      message.error(err.message);
    }
  }

  async function exportExcel() {
    try {
      const params = new URLSearchParams({ walletId: wallet.walletId, month: monthText });
      await download(`/transactions/export?${params}`, `giao-dich-${monthText}.xlsx`);
    } catch (err) {
      message.error(err.message);
    }
  }

  function openForm(transaction) {
    if (isReadOnly) return;
    // Trong ví đôi, ai ghi thì người đó sửa
    if (isCouple && transaction.id && !transaction.isMine) {
      message.info(`Khoản này do ${partner.name} ghi, chỉ ${partner.name} sửa được`);
      return;
    }
    setForm(({ key }) => ({ key: key + 1, open: true, transaction }));
  }

  function closeForm() {
    setForm((current) => ({ ...current, open: false }));
  }

  function handleSaved(date) {
    closeForm();
    // Chuyển tới tháng của khoản vừa ghi để người dùng thấy nó
    if (date) setMonth(dayjs(date).startOf('month'));
    reload();
  }

  const isFiltered = Object.values(filter).some(Boolean);

  return (
    <div className="relative mx-auto flex h-full max-w-4xl flex-col gap-3 px-3 pt-3 sm:px-8 tall:gap-4 tall:pt-6">
      <title>Giao dịch | Quản lý chi tiêu</title>

      <header className="flex shrink-0 flex-col items-center gap-1">
        <h1 className="sr-only tall:not-sr-only tall:text-2xl tall:font-semibold md:tall:text-3xl">
          Giao dịch
        </h1>
        <MonthPicker month={month} onChange={setMonth} />
      </header>

      {isReadOnly && <ReadOnlyNotice partnerName={partner.name} />}
      {isCouple ? (
        <CoupleMonthCard
          mine={data?.mine}
          partner={data?.partner}
          partnerName={partner.name}
          isLoading={!data && !error}
        />
      ) : (
        <MonthCard income={data?.income} expense={data?.expense} isLoading={!data && !error} />
      )}

      <TransactionFilters
        filter={filter}
        categories={categories}
        partnerName={partner?.name}
        onChange={(change) => setFilter((current) => ({ ...current, ...change }))}
        onExport={exportExcel}
      />

      {/* Chỉ phần này cuộn khi có nhiều giao dịch */}
      <section
        aria-label="Danh sách giao dịch"
        aria-busy={loading}
        className="min-h-0 flex-1 overflow-y-auto rounded-t-3xl bg-white shadow-sm ring-1 ring-ink/5"
      >
        {error && (
          <Result status="warning" title={error} extra={<Button onClick={reload}>Tải lại</Button>} />
        )}
        {!error && !data && <LoadingRows />}
        {!error && data && (
          <TransactionList
            key={monthText}
            data={data}
            categories={categories}
            partnerName={partner?.name}
            isDimmed={loading}
            isFiltered={isFiltered}
            isReadOnly={isReadOnly}
            onClearFilter={() => setFilter(NO_FILTER)}
            onLoadMore={loadMore}
            onOpen={openForm}
          />
        )}
      </section>

      {/* Nền mờ dần để nút không đè lên chữ của các dòng phía sau */}
      {!isReadOnly && (
        <div className="pointer-events-none absolute inset-x-3 bottom-0 z-10 flex h-20 items-end justify-center bg-linear-to-t from-white via-white/90 to-transparent pb-3 sm:inset-x-8 tall:h-28 tall:pb-5">
          <Button
            type="primary"
            size="large"
            shape="round"
            icon={<PlusOutlined />}
            disabled={!categories}
            onClick={() => openForm({})}
            className="pointer-events-auto px-7! font-semibold shadow-xl! shadow-note/40! motion-safe:animate-rise"
          >
            Ghi khoản mới
          </Button>
        </div>
      )}

      <TransactionForm
        key={form.key}
        open={form.open}
        transaction={form.transaction}
        walletId={wallet?.walletId}
        isCouple={isCouple}
        categories={categories ?? []}
        onClose={closeForm}
        onSaved={handleSaved}
      />
    </div>
  );
}
