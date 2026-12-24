import { useEffect, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import dayjs from 'dayjs';
import { Button, Result } from 'antd';
import { api, loadCategories } from '../../utils/api.js';
import LoadingRows from '../../components/LoadingRows.jsx';
import MonthPicker from '../../components/MonthPicker.jsx';
import { withTransition } from '../../utils/transition.js';
import BudgetForm from './BudgetForm.jsx';
import { LimitedRow, UnlimitedRow } from './BudgetRow.jsx';
import BudgetSummary from './BudgetSummary.jsx';

export default function Budgets() {
  const { type: walletType, isReadOnly } = useOutletContext();
  // { walletId, categories }, undefined khi chưa tải xong
  const [wallet, setWallet] = useState();
  const [month, setMonth] = useState(() => dayjs().startOf('month'));
  // { month, items }, undefined khi đang tải lần đầu
  const [data, setData] = useState();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  // Tăng lên để tải lại
  const [version, setVersion] = useState(0);
  // key tăng mỗi lần mở để form luôn mới, không lẫn giá trị của lần trước
  const [form, setForm] = useState({ key: 0, open: false, budget: {}, category: {} });
  const monthText = month.format('YYYY-MM');

  useEffect(() => {
    // Khi người dùng đổi tháng liên tiếp, chỉ nhận kết quả của lần cuối
    let isLatest = true;
    async function load() {
      setLoading(true);
      setError('');
      try {
        const current = wallet ?? (await loadCategories(walletType));
        const result = await api(`/budgets?walletId=${current.walletId}&month=${monthText}`);
        if (!isLatest) return;
        setWallet(current);
        const show = () => setData({ month: monthText, items: result });
        // Vừa đặt hay bỏ hạn mức: dòng đó trượt tới chỗ mới. Đổi tháng: cả danh sách hiện lại từ đầu
        if (data?.month === monthText) withTransition(show);
        else show();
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
  }, [monthText, version]);

  function openForm(budget, category) {
    setForm(({ key }) => ({ key: key + 1, open: true, budget, category }));
  }

  function closeForm() {
    setForm((current) => ({ ...current, open: false }));
  }

  function handleSaved() {
    closeForm();
    reload();
  }

  function reload() {
    setVersion((current) => current + 1);
  }

  // Chia thành hai nhóm: đã đặt hạn mức và chưa đặt
  const limitedRows = [];
  const unlimitedRows = [];
  for (const budget of data?.items ?? []) {
    const category = wallet.categories.find((item) => item.id === budget.categoryId);
    // Danh mục vừa được tạo ở nơi khác sau khi trang này đã tải
    if (!category) continue;
    if (budget.limit) limitedRows.push({ budget, category });
    // Danh mục đang ẩn không đặt được hạn mức mới nên không cần hiện
    else if (!category.hidden) unlimitedRows.push({ budget, category });
  }

  return (
    <div className="mx-auto flex h-full max-w-4xl flex-col gap-3 px-3 pt-3 sm:px-8 tall:gap-4 tall:pt-6">
      <title>Ngân sách | Quản lý chi tiêu</title>

      <header className="flex shrink-0 flex-col items-center gap-1">
        <h1 className="sr-only tall:not-sr-only tall:text-2xl tall:font-semibold md:tall:text-3xl">
          Ngân sách
        </h1>
        <MonthPicker month={month} onChange={setMonth} ahead={1} />
      </header>

      <BudgetSummary tone={walletType} isReadOnly={isReadOnly} isLoading={!data && !error} budgets={limitedRows.map((row) => row.budget)} />

      {/* Chỉ phần này cuộn khi có nhiều danh mục */}
      <section
        aria-label="Danh sách ngân sách"
        aria-busy={loading}
        className="min-h-0 flex-1 overflow-y-auto rounded-t-3xl bg-white pb-4 shadow-sm ring-1 ring-ink/5"
      >
        {error && (
          <Result status="warning" title={error} extra={<Button onClick={reload}>Tải lại</Button>} />
        )}
        {!error && !data && <LoadingRows />}
        {!error && data && (
          <div
            key={data.month}
            className={`transition-opacity duration-300 ${loading ? 'pointer-events-none opacity-50' : ''}`}
          >
            {limitedRows.length > 0 && (
              <ul aria-label="Đã đặt hạn mức">
                {limitedRows.map(({ budget, category }, index) => (
                  <LimitedRow
                    key={category.id}
                    budget={budget}
                    category={category}
                    index={index}
                    isReadOnly={isReadOnly}
                    onClick={() => openForm(budget, category)}
                  />
                ))}
              </ul>
            )}
            {unlimitedRows.length > 0 && (
              <>
                <h2 className="animate-rise px-4 pt-4 pb-2 text-sm text-ink/70 sm:px-6">Chưa đặt hạn mức</h2>
                <ul aria-label="Chưa đặt hạn mức">
                  {unlimitedRows.map(({ budget, category }, index) => (
                    <UnlimitedRow
                      key={category.id}
                      budget={budget}
                      category={category}
                      index={limitedRows.length + index}
                      isReadOnly={isReadOnly}
                      onClick={() => openForm(budget, category)}
                    />
                  ))}
                </ul>
              </>
            )}
          </div>
        )}
      </section>

      <BudgetForm
        key={form.key}
        open={form.open}
        budget={form.budget}
        category={form.category}
        month={month}
        onClose={closeForm}
        onSaved={handleSaved}
      />
    </div>
  );
}
