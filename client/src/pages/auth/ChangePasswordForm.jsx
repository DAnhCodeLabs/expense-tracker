import { useState } from 'react';
import { App, Form, Input } from 'antd';
import FormModal from '../../components/FormModal.jsx';
import { api } from '../../utils/api.js';
import PasswordStrength from './PasswordStrength.jsx';

// Hộp thoại đổi mật khẩu
export default function ChangePasswordForm({ open, onClose }) {
  const [form] = Form.useForm();
  const [saving, setSaving] = useState(false);
  const newPassword = Form.useWatch('newPassword', form) ?? '';
  const { message } = App.useApp();

  async function submit({ currentPassword, newPassword }) {
    setSaving(true);
    try {
      await api('/auth/password', { method: 'PUT', body: { currentPassword, newPassword } });
      message.success('Đã đổi mật khẩu');
      onClose();
    } catch (err) {
      // 403: sai mật khẩu hiện tại. Báo ngay dưới ô đó
      if (err.status === 403) form.setFields([{ name: 'currentPassword', errors: [err.message] }]);
      else message.error(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <FormModal
      open={open}
      title="Đổi mật khẩu"
      okText="Đổi mật khẩu"
      form={form}
      formId="password-form"
      focusField="currentPassword"
      saving={saving}
      onClose={onClose}
    >
      <Form
        id="password-form"
        form={form}
        layout="vertical"
        requiredMark={false}
        preserve={false}
        validateTrigger="onSubmit"
        onFinish={submit}
        className="mt-4! [&_label]:font-semibold"
      >
        <Form.Item
          name="currentPassword"
          label="Mật khẩu hiện tại"
          rules={[{ required: true, message: 'Hãy nhập mật khẩu hiện tại' }]}
        >
          <Input.Password size="large" autoComplete="current-password" />
        </Form.Item>
        <Form.Item
          name="newPassword"
          label="Mật khẩu mới"
          validateFirst
          extra={<PasswordStrength password={newPassword} />}
          rules={[
            { required: true, message: 'Hãy nhập mật khẩu mới' },
            { min: 8, message: 'Mật khẩu cần ít nhất 8 ký tự' },
            ({ getFieldValue }) => ({
              validator: async (_, value) => {
                if (value === getFieldValue('currentPassword')) throw new Error('Mật khẩu mới phải khác mật khẩu hiện tại');
              },
            }),
          ]}
        >
          <Input.Password size="large" autoComplete="new-password" />
        </Form.Item>
        <Form.Item
          name="confirmPassword"
          label="Nhập lại mật khẩu mới"
          rules={[
            ({ getFieldValue }) => ({
              validator: async (_, value) => {
                if (value !== getFieldValue('newPassword')) throw new Error('Hai lần nhập chưa giống nhau');
              },
            }),
          ]}
        >
          <Input.Password size="large" autoComplete="new-password" />
        </Form.Item>
      </Form>
      <p className="mb-2 text-center text-sm text-balance text-ink/70">
        Đổi xong, các thiết bị khác phải đăng nhập lại. Thiết bị này thì không.
      </p>
    </FormModal>
  );
}
