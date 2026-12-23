import { useState } from 'react';
import dayjs from 'dayjs';
import { App, Button, DatePicker, Form, Input, InputNumber, Modal, Segmented } from 'antd';
import { CategoryIcon } from '../categories/icons.jsx';
import { api } from '../api.js';
import { formatMoney } from '../format.js';

const MAX_AMOUNT = 999_999_999_999;

// Hộp thoại dùng chung cho ghi mới và sửa. transaction có id là sửa
export default function TransactionForm({ open, transaction, categories, onClose, onSaved }) {
  const [form] = Form.useForm();
  const [saving, setSaving] = useState(false);
  const [type, setType] = useState(transaction.type ?? 'expense');
  const { message, modal } = App.useApp();
  const isEdit = Boolean(transaction.id);

  // Danh mục đang ẩn chỉ hiện khi khoản đang sửa đã thuộc về nó
  const choices = categories.filter(
    (item) => item.type === type && (!item.hidden || item.id === transaction.categoryId),
  );

  function changeType(value) {
    setType(value);
    form.setFieldValue('categoryId', undefined);
  }

  async function submit({ amount, categoryId, date, note = '' }) {
    setSaving(true);
    try {
      const body = { amount, categoryId, note, date: date.format('YYYY-MM-DD') };
      if (isEdit) await api(`/transactions/${transaction.id}`, { method: 'PUT', body });
      else await api('/transactions', { method: 'POST', body });
      message.success(isEdit ? 'Đã lưu thay đổi' : `Đã ghi ${formatMoney(amount)}`);
      onSaved(body.date);
    } catch (err) {
      message.error(err.message);
      setSaving(false);
    }
  }

  function confirmRemove() {
    modal.confirm({
      title: `Xóa khoản ${formatMoney(transaction.amount)}?`,
      content: 'Xóa rồi thì không lấy lại được.',
      okText: 'Xóa',
      okButtonProps: { danger: true },
      cancelText: 'Giữ lại',
      centered: true,
      onOk: async () => {
        try {
          await api(`/transactions/${transaction.id}`, { method: 'DELETE' });
          message.success('Đã xóa');
          onSaved();
        } catch (err) {
          message.error(err.message);
        }
      },
    });
  }

  return (
    <Modal
      open={open}
      title={<span className="block text-center">{isEdit ? 'Sửa giao dịch' : 'Ghi khoản mới'}</span>}
      centered
      width={440}
      destroyOnHidden
      // Đặt con trỏ khi hộp thoại đã mở hẳn. autoFocus không chạy với người tắt hiệu ứng
      afterOpenChange={(isOpen) => isOpen && form.getFieldInstance('amount')?.focus()}
      onCancel={onClose}
      footer={
        <div className="flex gap-2">
          {isEdit ? (
            <Button danger size="large" className="flex-1" onClick={confirmRemove}>
              Xóa
            </Button>
          ) : (
            <Button size="large" className="flex-1" onClick={onClose}>
              Hủy
            </Button>
          )}
          <Button
            type="primary"
            size="large"
            className="flex-1"
            loading={saving}
            // Nút nằm ngoài form nên phải chỉ rõ form, nhờ vậy nhấn Enter ở ô nào cũng gửi được
            htmlType="submit"
            form="transaction-form"
          >
            {isEdit ? 'Lưu' : 'Ghi'}
          </Button>
        </div>
      }
    >
      <Form
        id="transaction-form"
        form={form}
        requiredMark={false}
        validateTrigger="onSubmit"
        initialValues={{ ...transaction, date: dayjs(transaction.date) }}
        onFinish={submit}
        className="[&_.ant-form-item]:mb-3"
      >
        <Form.Item
          name="amount"
          rules={[{ required: true, message: 'Hãy nhập số tiền' }]}
          className="mb-0! text-center"
        >
          <InputNumber
            aria-label="Số tiền"
            placeholder="0"
            inputMode="numeric"
            controls={false}
            min={1}
            max={MAX_AMOUNT}
            precision={0}
            // Chữ "đ" ẩn bên trái để số tiền vẫn nằm chính giữa
            prefix={<span className="invisible text-lg">đ</span>}
            suffix={<span className="text-lg text-ink/60">đ</span>}
            variant="borderless"
            // Hiện 50.000 nhưng giá trị thật vẫn là số 50000
            formatter={(value) => `${value}`.replace(/\B(?=(\d{3})+$)/g, '.')}
            parser={(text) => text.replace(/\D/g, '')}
            className="w-full! text-3xl! font-semibold [&_input]:text-center!"
          />
        </Form.Item>
        <AmountHints form={form} />

        <Segmented
          block
          value={type}
          onChange={changeType}
          options={[
            { value: 'expense', label: 'Khoản chi' },
            { value: 'income', label: 'Khoản thu' },
          ]}
          className="mb-3"
        />

        <Form.Item name="categoryId" rules={[{ required: true, message: 'Hãy chọn danh mục' }]}>
          <CategoryPicker key={type} categories={choices} />
        </Form.Item>

        <div className="grid grid-cols-[8.5rem_1fr] gap-2">
          <Form.Item name="date">
            <DatePicker
              aria-label="Ngày"
              format="DD/MM/YYYY"
              allowClear={false}
              inputReadOnly
              disabledDate={(date) => date.isAfter(dayjs(), 'day')}
              className="w-full"
            />
          </Form.Item>
          <Form.Item name="note">
            <Input aria-label="Ghi chú" placeholder="Ghi chú, ví dụ: phở sáng" maxLength={200} />
          </Form.Item>
        </div>
      </Form>
    </Modal>
  );
}

// Gõ 50 thì gợi ý 50.000đ, 500.000đ, 5.000.000đ để khỏi gõ nhiều số 0
function AmountHints({ form }) {
  const amount = Form.useWatch('amount', form);
  const hints = amount > 0 && amount < 1000 ? [1000, 10000, 100000].map((times) => amount * times) : [];

  return (
    <div className="mb-3 flex h-8 items-center justify-center gap-2">
      {hints.map((hint) => (
        <Button
          key={hint}
          size="small"
          shape="round"
          onClick={() => form.setFieldValue('amount', hint)}
          className="motion-safe:animate-pop"
        >
          {formatMoney(hint)}
        </Button>
      ))}
    </div>
  );
}

// value và onChange do Form.Item truyền vào
function CategoryPicker({ categories, value, onChange }) {
  return (
    <div
      role="radiogroup"
      aria-label="Danh mục"
      className="grid max-h-44 grid-cols-4 gap-1 overflow-y-auto"
    >
      {categories.map((category, index) => (
        <label
          key={category.id}
          className="min-w-0 animate-pop cursor-pointer"
          style={{ animationDelay: `${index * 30}ms` }}
        >
          <input
            type="radio"
            name="category"
            checked={value === category.id}
            onChange={() => onChange(category.id)}
            className="peer sr-only"
          />
          <span className="flex flex-col items-center gap-1 rounded-2xl border-2 border-transparent py-1.5 text-sm transition peer-checked:border-note peer-checked:bg-note/5 peer-focus-visible:outline-2 peer-focus-visible:outline-note hover:bg-paper">
            <CategoryIcon icon={category.icon} type={category.type} className="size-10 text-xl" />
            <span className="w-full truncate px-1 text-center">{category.name}</span>
          </span>
        </label>
      ))}
    </div>
  );
}
