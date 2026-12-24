import { useEffect, useState } from 'react';
import { Button, Input, Segmented, Select } from 'antd';
import { FileExcelOutlined, SearchOutlined } from '@ant-design/icons';

const SEGMENTED =
  'min-w-0 flex-1 max-[23rem]:[&_.ant-segmented-item-label]:px-1 lg:w-56 lg:flex-none';

// Hàng lọc và nút xem Excel. Có partnerName là ví đôi: lọc theo người trả thay cho thu, chi
export default function TransactionFilters({ filter, categories = [], partnerName, onChange, onOpenExcel }) {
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
      {partnerName ? (
        <Segmented
          block
          value={filter.payer}
          onChange={(payer) => onChange({ payer })}
          options={[
            { value: '', label: 'Tất cả' },
            { value: 'mine', label: 'Bạn' },
            { value: 'partner', label: partnerName },
          ]}
          className={SEGMENTED}
        />
      ) : (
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
          className={SEGMENTED}
        />
      )}
      <Button
        aria-label="Xem Excel"
        title="Xem các giao dịch của tháng này dạng Excel, rồi tải về nếu muốn"
        icon={<FileExcelOutlined className="text-emerald-700" />}
        disabled={categories.length === 0}
        onClick={onOpenExcel}
        className="lg:order-last"
      >
        Xem Excel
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
