import { useState } from 'react';
import dayjs from 'dayjs';
import { App, Button, DatePicker, Form, Input, Modal, Segmented } from 'antd';
import { CategoryIcon } from '../../components/CategoryIcon.jsx';
import { api } from '../../utils/api.js';
import { describeBudget } from '../../utils/budgetStatus.js';
import { formatMoney } from '../../utils/format.js';
import MoneyField from '../../components/MoneyField.jsx';

// Hộp thoại dùng chung cho ghi mới và sửa. transaction có id là sửa
export default function TransactionForm({ open, transaction, walletId, categories, onClose, onSaved }) {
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
      if (type === 'expense') remindBudget(body);
    } catch (err) {
      message.error(err.message);
      setSaving(false);
    }
  }

  // Khoản chi vừa ghi làm danh mục sắp hết hoặc vượt ngân sách của tháng thì nhắc
  async function remindBudget({ categoryId, date }) {
    try {
      const budgets = await api(`/budgets?walletId=${walletId}&month=${date.slice(0, 7)}`);
      const budget = budgets.find((item) => item.categoryId === categoryId);
      if (!budget?.limit) return;
      const { level, text } = describeBudget(budget);
      const { name } = categories.find((item) => item.id === categoryId);
      if (level !== 'ok') message.warning(`Ngân sách "${name}": ${text}`, 6);
    } catch {
      // Khoản chi đã ghi xong. Không tải được ngân sách thì chỉ bỏ qua lời nhắc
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
        <MoneyField form={form} label="Số tiền" />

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
