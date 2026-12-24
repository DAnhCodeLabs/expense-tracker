import { useState } from 'react';
import { App, Form, Modal } from 'antd';
import MoneyField from '../../components/MoneyField.jsx';
import { api } from '../../utils/api.js';

// Hộp thoại nhập số tiền đang có trước khi bắt đầu dùng ứng dụng
export default function OpeningBalanceForm({ open, walletId, openingBalance, onClose, onSaved }) {
  const [form] = Form.useForm();
  const [saving, setSaving] = useState(false);
  const { message } = App.useApp();

  async function submit({ amount }) {
    setSaving(true);
    try {
      await api(`/wallets/${walletId}`, { method: 'PUT', body: { openingBalance: amount } });
      message.success('Đã lưu số tiền ban đầu');
      onSaved();
    } catch (err) {
      message.error(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open={open}
      title={<span className="block text-center">Số tiền ban đầu</span>}
      okText="Lưu"
      cancelText="Hủy"
      centered
      width={420}
      destroyOnHidden
      confirmLoading={saving}
      afterOpenChange={(isOpen) => isOpen && form.getFieldInstance('amount')?.focus()}
      okButtonProps={{ size: 'large', className: 'flex-1', htmlType: 'submit', form: 'balance-form' }}
      cancelButtonProps={{ size: 'large', className: 'flex-1' }}
      styles={{ footer: { display: 'flex' } }}
      onCancel={onClose}
    >
      <p className="mt-3 mb-2 text-center text-sm text-balance text-ink/70">
        Tổng tiền mặt và tiền trong tài khoản bạn có trước khoản đầu tiên ghi ở đây. Chưa có thì nhập 0.
      </p>
      <Form
        id="balance-form"
        form={form}
        preserve={false}
        validateTrigger="onSubmit"
        initialValues={{ amount: openingBalance }}
        onFinish={submit}
      >
        <MoneyField form={form} label="Số tiền ban đầu" min={0} />
      </Form>
    </Modal>
  );
}
