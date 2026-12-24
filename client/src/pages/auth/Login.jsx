import { Form, Input } from 'antd';
import { LockOutlined, MailOutlined } from '@ant-design/icons';
import AuthForm from './AuthForm.jsx';

export default function Login({ onSuccess }) {
  return (
    <AuthForm
      title="Mừng bạn quay lại"
      description="Đăng nhập để ghi tiếp chi tiêu của bạn."
      path="/auth/login"
      submitText="Đăng nhập"
      onSuccess={onSuccess}
    >
      <Form.Item
        name="email"
        label="Email"
        validateFirst
        rules={[
          { required: true, message: 'Hãy nhập email' },
          { type: 'email', message: 'Email không hợp lệ' },
        ]}
      >
        <Input
          prefix={<MailOutlined />}
          type="email"
          autoComplete="email"
          placeholder="ban@example.com"
        />
      </Form.Item>
      <Form.Item
        name="password"
        label="Mật khẩu"
        rules={[{ required: true, message: 'Hãy nhập mật khẩu' }]}
      >
        <Input.Password prefix={<LockOutlined />} autoComplete="current-password" />
      </Form.Item>
    </AuthForm>
  );
}
