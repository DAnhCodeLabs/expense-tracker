import { useState } from 'react';
import { App, Button, Form, Modal } from 'antd';
import { api } from '../../utils/api.js';
import { CategoryIcon } from '../../components/CategoryIcon.jsx';
import { formatMoney } from '../../utils/format.js';
import MoneyField from '../../components/MoneyField.jsx';
import { describeCarried } from '../../utils/budgetStatus.js';

// Hộp thoại đặt, sửa, bỏ hạn mức của một danh mục từ tháng đang xem
export default function BudgetForm({ open, budget, category, month, onClose, onSaved }) {
  const [form] = Form.useForm();
  const [saving, setSaving] = useState(false);
  const { message, modal } = App.useApp();
  const isEdit = Boolean(budget.limit);
  const monthText = month.format('YYYY-MM');
  const monthLabel = `tháng ${month.format('M/YYYY')}`;

  async function submit({ amount }) {
    setSaving(true);
    try {
      const body = { categoryId: category.id, month: monthText, limit: amount };
      await api('/budgets', { method: 'PUT', body });
      message.success(`Đã đặt ${formatMoney(amount)} mỗi tháng cho "${category.name}"`);
      onSaved();
    } catch (err) {
      message.error(err.message);
      setSaving(false);
    }
  }

  function confirmRemove() {
    modal.confirm({
      title: `Bỏ hạn mức của "${category.name}"?`,
      content: `Từ ${monthLabel} trở đi sẽ không còn hạn mức, phần dư hay vượt cũng không chuyển tiếp. Các tháng trước giữ nguyên.`,
      okText: 'Bỏ hạn mức',
      okButtonProps: { danger: true },
      cancelText: 'Giữ lại',
      centered: true,
      onOk: async () => {
        try {
          await api(`/budgets/${category.id}?month=${monthText}`, { method: 'DELETE' });
          message.success('Đã bỏ hạn mức');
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
      title={<span className="block text-center">{isEdit ? 'Sửa hạn mức' : 'Đặt hạn mức'}</span>}
      centered
      width={420}
      destroyOnHidden
      afterOpenChange={(isOpen) => isOpen && form.getFieldInstance('amount')?.focus()}
      onCancel={onClose}
      footer={
        <div className="flex gap-2">
          {isEdit ? (
            <Button danger size="large" className="flex-1" onClick={confirmRemove}>
              Bỏ hạn mức
            </Button>
          ) : (
            <Button size="large" className="flex-1" onClick={onClose}>
              Hủy
            </Button>
          )}
          {/* Danh mục đang ẩn chỉ bỏ được hạn mức, không đặt mới */}
          {!category.hidden && (
            <Button
              type="primary"
              size="large"
              className="flex-1"
              loading={saving}
              htmlType="submit"
              form="budget-form"
            >
              Lưu
            </Button>
          )}
        </div>
      }
    >
      <div className="mt-4 mb-2 flex flex-col items-center gap-2">
        <CategoryIcon icon={category.icon} type="expense" className="size-14 animate-pop text-2xl" />
        <span className="max-w-full truncate font-semibold">{category.name}</span>
      </div>
      <Form
        id="budget-form"
        form={form}
        disabled={category.hidden}
        validateTrigger="onSubmit"
        initialValues={{ amount: budget.limit }}
        onFinish={submit}
      >
        <MoneyField form={form} label="Hạn mức mỗi tháng" />
      </Form>
      <p className="text-center text-sm text-balance text-ink/70">
        {category.hidden
          ? 'Danh mục này đang ẩn nên chỉ bỏ được hạn mức.'
          : `Áp dụng mỗi tháng, từ ${monthLabel} tới khi bạn đổi lại. Tháng dư thì cộng, tháng vượt thì trừ vào tháng sau.`}
      </p>
      {isEdit && budget.carried !== 0 && (
        <p className="mt-2 text-center text-sm font-semibold">{describeCarried(budget.carried)}</p>
      )}
    </Modal>
  );
}
