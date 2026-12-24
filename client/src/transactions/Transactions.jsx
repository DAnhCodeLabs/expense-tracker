import { useEffect, useState } from 'react';
import dayjs from 'dayjs';
import { App, Button, DatePicker, Input, Result, Segmented, Select, Skeleton } from 'antd';
import {
  FileExcelOutlined,
  LeftOutlined,
  PlusOutlined,
  RightOutlined,
  SearchOutlined,
} from '@ant-design/icons';
import { api, download, loadCategories } from '../api.js';
import { withTransition } from '../transition.js';
import MonthCard from './MonthCard.jsx';
import TransactionForm from './TransactionForm.jsx';
import TransactionList from './TransactionList.jsx';

const NO_FILTER = { type: '', categoryId: null, q: '' };

export default function Transactions() {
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
        const current = wallet ?? (await loadCategories());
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
    setForm(({ key }) => ({ key: key + 1, open: true, transaction }));
  }

  function closeForm() {
    setForm((current) => ({ ...current, open: false }));
  }

  function handleSaved(date) {
    closeForm();
    // Chuyển tới tháng của khoản vừa ghi để người dùng thấy nó
    if (date) setMonth(dayjs(date).startOf('month'));
    setVersion((current) => current + 1);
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

      <MonthCard income={data?.income} expense={data?.expense} />

      <Filters
        filter={filter}
        categories={categories}
        onChange={(change) => setFilter((current) => ({ ...current, ...change }))}
        onExport={exportExcel}
      />

      {/* Chỉ phần này cuộn khi có nhiều giao dịch */}
      <section
        aria-label="Danh sách giao dịch"
        aria-busy={loading}
        className="min-h-0 flex-1 overflow-y-auto rounded-t-3xl bg-white shadow-sm ring-1 ring-ink/5"
      >
        {error ? (
          <Result
            status="warning"
            title={error}
            extra={<Button onClick={() => setVersion((current) => current + 1)}>Tải lại</Button>}
          />
        ) : !data ? (
          <div className="space-y-5 p-6">
            {[1, 2, 3, 4].map((row) => (
              <Skeleton key={row} active avatar={{ shape: 'square' }} title={false} paragraph={{ rows: 2 }} />
            ))}
          </div>
        ) : (
          <TransactionList
            key={monthText}
            data={data}
            categories={categories}
            isDimmed={loading}
            isFiltered={isFiltered}
            onClearFilter={() => setFilter(NO_FILTER)}
            onLoadMore={loadMore}
            onOpen={openForm}
          />
        )}
      </section>

      {/* Nền mờ dần để nút không đè lên chữ của các dòng phía sau */}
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

      <TransactionForm
        key={form.key}
        open={form.open}
        transaction={form.transaction}
        categories={categories ?? []}
        onClose={closeForm}
        onSaved={handleSaved}
      />
    </div>
  );
}

function MonthPicker({ month, onChange }) {
  const isCurrent = month.isSame(dayjs(), 'month');

  return (
    <div className="flex items-center gap-1">
      <Button
        type="text"
        shape="circle"
        aria-label="Tháng trước"
        icon={<LeftOutlined />}
        onClick={() => onChange(month.subtract(1, 'month'))}
      />
      <DatePicker
        picker="month"
        aria-label="Chọn tháng"
        value={month}
        format="[Tháng] M, YYYY"
        allowClear={false}
        inputReadOnly
        suffix={null}
        variant="borderless"
        disabledDate={(date) => date.isAfter(dayjs(), 'month')}
        onChange={onChange}
        className="w-40 cursor-pointer [&_input]:cursor-pointer [&_input]:text-center [&_input]:text-base! [&_input]:font-semibold"
      />
      <Button
        type="text"
        shape="circle"
        aria-label="Tháng sau"
        icon={<RightOutlined />}
        disabled={isCurrent}
        onClick={() => onChange(month.add(1, 'month'))}
      />
    </div>
  );
}

function Filters({ filter, categories = [], onChange, onExport }) {
  const [text, setText] = useState(filter.q);

  // Chờ người dùng ngừng gõ rồi mới tìm
  useEffect(() => {
    if (text === filter.q) return;
    const timer = setTimeout(() => onChange({ q: text }), 300);
    return () => clearTimeout(timer);
  }, [text]);

  // Bấm "Bỏ lọc" thì xóa luôn chữ trong ô tìm
  useEffect(() => setText(filter.q), [filter.q]);

  const options = categories
    .filter((category) => !filter.type || category.type === filter.type)
    .map((category) => ({ value: category.id, label: category.name }));

  return (
    <div className="flex shrink-0 flex-wrap gap-x-2 gap-y-1">
      <Segmented
        block
        value={filter.type}
        // Đổi thu, chi thì bỏ danh mục đang lọc, vì danh mục chỉ thuộc một loại
        onChange={(type) => onChange({ type, categoryId: null })}
        options={[
          { value: '', label: 'Tất cả' },
          { value: 'expense', label: 'Chi' },
          { value: 'income', label: 'Thu' },
        ]}
        className="min-w-0 flex-1 max-[23rem]:[&_.ant-segmented-item-label]:px-1 lg:w-56 lg:flex-none"
      />
      <Button
        aria-label="Tải Excel"
        title="Tải các giao dịch của tháng này về file Excel"
        icon={<FileExcelOutlined className="text-emerald-700" />}
        disabled={categories.length === 0}
        onClick={onExport}
        className="lg:order-last"
      >
        Tải Excel
      </Button>
      {/* Dưới cỡ máy tính: ngắt xuống hàng thứ hai */}
      <div className="basis-full lg:hidden" />
      <Select
        allowClear
        aria-label="Lọc theo danh mục"
        placeholder="Danh mục"
        value={filter.categoryId}
        options={options}
        onChange={(categoryId = null) => onChange({ categoryId })}
        className="w-32 sm:w-44"
      />
      <Input
        allowClear
        aria-label="Tìm trong ghi chú"
        placeholder="Tìm trong ghi chú"
        prefix={<SearchOutlined />}
        value={text}
        maxLength={50}
        onChange={(event) => setText(event.target.value)}
        className="min-w-0 flex-1"
      />
    </div>
  );
}
