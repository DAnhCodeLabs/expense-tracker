import { useEffect, useState } from 'react';
import { useNavigate, useOutletContext, useSearchParams } from 'react-router-dom';
import { App, Button, Result, Skeleton } from 'antd';
import {
  ArrowLeftOutlined,
  CheckOutlined,
  DownloadOutlined,
  FileExcelFilled,
  SwapOutlined,
} from '@ant-design/icons';
import { api, download, loadWalletId } from '../../utils/api.js';
import MonthPicker from '../../components/MonthPicker.jsx';
import { readMonth } from '../../utils/month.js';
import ExcelSheet from './ExcelSheet.jsx';

// Xem nội dung file Excel của một tháng rồi mới tải về
export default function ExcelPreview() {
  const { type: walletType } = useOutletContext();
  // Tháng nằm trên địa chỉ trang, nên tải lại trang vẫn đúng tháng đang xem
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const month = readMonth(params.get('month'));
  const monthText = month.format('YYYY-MM');

  // { query, sheet }, undefined khi đang tải. query: ví và tháng, dùng lại khi tải file
  const [data, setData] = useState();
  const sheet = data?.sheet;
  const [error, setError] = useState('');
  // Tăng lên để tải lại
  const [version, setVersion] = useState(0);

  useEffect(() => {
    // Khi đổi tháng liên tiếp, chỉ nhận kết quả của lần cuối
    let isLatest = true;
    async function load() {
      setData(undefined);
      setError('');
      try {
        const walletId = await loadWalletId(walletType);
        const query = new URLSearchParams({ walletId, month: monthText });
        const result = await api(`/transactions/export/preview?${query}`);
        if (isLatest) setData({ query, sheet: result });
      } catch (err) {
        if (isLatest) setError(err.message);
      }
    }
    load();
    return () => {
      isLatest = false;
    };
  }, [monthText, walletType, version]);

  return (
    <div className="mx-auto flex h-full max-w-5xl flex-col gap-3 px-3 py-3 sm:px-8 tall:gap-4 tall:py-6">
      <title>Xem file Excel | Quản lý chi tiêu</title>

      {/* Màn hình thấp không hiện tiêu đề: dời ô chọn tháng sang phải cho xa nút quay lại */}
      <header className="relative flex shrink-0 flex-col items-end gap-1 sm:items-center tall:items-center">
        <Button
          type="text"
          aria-label="Về trang Giao dịch"
          icon={<ArrowLeftOutlined />}
          onClick={() => navigate(`/transactions?month=${monthText}`)}
          className="absolute! top-0 left-0"
        >
          <span className="hidden sm:inline">Giao dịch</span>
        </Button>
        <h1 className="sr-only tall:not-sr-only tall:text-2xl tall:font-semibold md:tall:text-3xl">
          Xem file Excel
        </h1>
        <MonthPicker
          month={month}
          onChange={(value) => setParams({ month: value.format('YYYY-MM') }, { replace: true })}
        />
      </header>

      <section
        aria-label="Nội dung file Excel"
        aria-busy={!sheet && !error}
        className="flex min-h-0 flex-1 animate-rise flex-col overflow-hidden rounded-3xl bg-white shadow-lg shadow-ink/5 ring-1 ring-ink/10"
      >
        <FileBar key={`${walletType}-${monthText}`} sheet={sheet} query={data?.query} />
        {error && (
          <Result
            status="warning"
            title={error}
            extra={<Button onClick={() => setVersion((current) => current + 1)}>Tải lại</Button>}
          />
        )}
        {!error && !sheet && <LoadingSheet />}
        {sheet?.rows.length === 0 && <EmptySheet />}
        {sheet?.rows.length > 0 && (
          <>
            {/* Chỉ phần này cuộn */}
            <div tabIndex={0} role="group" aria-label="Bảng tính" className="min-h-0 flex-1 overflow-auto focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-note">
              <ExcelSheet key={monthText} sheet={sheet} />
            </div>
            <SheetTab name={sheet.sheetName} />
          </>
        )}
      </section>
    </div>
  );
}

// Thanh trên cùng: tên file và nút tải
function FileBar({ sheet, query }) {
  // idle: chưa tải, loading: đang tải, done: vừa tải xong
  const [status, setStatus] = useState('idle');
  const { message } = App.useApp();
  const canDownload = sheet?.rows.length > 0;

  // Hiện dấu tích một lúc rồi trở lại như cũ
  useEffect(() => {
    if (status !== 'done') return;
    const timer = setTimeout(() => setStatus('idle'), 2500);
    return () => clearTimeout(timer);
  }, [status]);

  async function handleDownload() {
    setStatus('loading');
    try {
      await download(`/transactions/export?${query}`, sheet.fileName);
      setStatus('done');
    } catch (err) {
      setStatus('idle');
      message.error(err.message);
    }
  }

  return (
    <div className="flex shrink-0 items-center gap-3 border-b border-ink/10 px-3 py-2.5 sm:px-5 sm:py-3">
      <span
        aria-hidden="true"
        className="flex size-10 shrink-0 animate-pop items-center justify-center rounded-xl bg-emerald-700 text-xl text-white"
      >
        <FileExcelFilled />
      </span>
      <div className="min-w-0 flex-1">
        {sheet ? (
          <div className="animate-appear">
            <p className="line-clamp-2 text-xs font-semibold break-all sm:text-base">{sheet.fileName}</p>
            <p className="truncate text-sm text-ink/70">{sheet.rows.length} giao dịch</p>
          </div>
        ) : (
          <Skeleton active title={false} paragraph={{ rows: 2, width: ['60%', '35%'] }} className="max-w-60 [&_li+li]:mt-2!" />
        )}
      </div>
      <Button
        type="primary"
        size="large"
        icon={status === 'done' ? <CheckOutlined className="motion-safe:animate-pop" /> : <DownloadOutlined />}
        loading={status === 'loading'}
        disabled={!canDownload}
        onClick={handleDownload}
        className="min-w-32 font-semibold max-sm:px-2!"
      >
        {status === 'done' ? 'Đã tải' : 'Tải xuống'}
      </Button>
    </div>
  );
}

// Thanh dưới cùng: tên trang tính như trong Excel
function SheetTab({ name }) {
  return (
    <div className="flex shrink-0 items-stretch justify-between gap-3 border-t border-ink/10 bg-paper pr-3 sm:pr-5">
      <span className="border-b-2 border-emerald-700 bg-white px-4 py-2 text-sm font-semibold whitespace-nowrap text-emerald-800 sm:px-6">
        {name}
      </span>
      <span className="flex items-center gap-1.5 text-sm whitespace-nowrap text-ink/70 lg:hidden">
        <SwapOutlined aria-hidden="true" />
        Vuốt ngang
      </span>
    </div>
  );
}

function LoadingSheet() {
  return (
    <div className="animate-late space-y-3 p-5">
      {Array.from({ length: 8 }, (_, index) => (
        <Skeleton.Input key={index} active block size="small" />
      ))}
    </div>
  );
}

function EmptySheet() {
  return (
    <div className="flex flex-1 animate-rise flex-col items-center justify-center gap-2 px-6 py-8 text-center">
      <span
        aria-hidden="true"
        className="flex size-14 items-center justify-center rounded-2xl bg-emerald-700/10 text-2xl text-emerald-700"
      >
        <FileExcelFilled />
      </span>
      <p className="font-semibold">Tháng này chưa có khoản nào</p>
      <p className="text-sm text-ink/70">Chọn tháng khác, hoặc ghi giao dịch rồi quay lại đây.</p>
    </div>
  );
}
