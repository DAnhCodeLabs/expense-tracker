import { useState } from 'react';
import dayjs from 'dayjs';
import { App, Form } from 'antd';
import DateField from '../../components/DateField.jsx';
import FormModal from '../../components/FormModal.jsx';
import MoneyField from '../../components/MoneyField.jsx';
import { api } from '../../utils/api.js';
import { formatMoney } from '../../utils/format.js';

// Hộp thoại ghi nhận mình đã gửi tiền cho người kia
export default function SettlementForm({ open, walletId, partnerName, debt, onClose, onSaved }) {
  const [form] = Form.useForm();
  const [saving, setSaving] = useState(false);
  const { message } = App.useApp();

  async function submit({ amount, date }) {
    setSaving(true);
    try {
      const body = { walletId, amount, date: date.format('YYYY-MM-DD') };
      await api('/settlements', { method: 'POST', body });
      message.success(`Đã ghi nhận ${formatMoney(amount)}`);
      onSaved();
    } catch (err) {
      message.error(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <FormModal
      open={open}
      title="Ghi nhận đã gửi tiền"
      okText="Ghi nhận"
      form={form}
      formId="settlement-form"
      focusField="amount"
      saving={saving}
      onClose={onClose}
    >
      <p className="mt-3 mb-2 text-center text-sm text-balance text-ink/70">
        Ứng dụng chỉ ghi lại, không chuyển tiền thật. Hãy gửi tiền cho {partnerName} trước.
      </p>
      <Form
        id="settlement-form"
        form={form}
        preserve={false}
        validateTrigger="onSubmit"
        initialValues={{ amount: debt, date: dayjs() }}
        onFinish={submit}
        className="[&_.ant-form-item]:mb-3"
      >
        <MoneyField form={form} label="Số tiền đã gửi" max={debt} />
        <DateField />
      </Form>
    </FormModal>
  );
}
