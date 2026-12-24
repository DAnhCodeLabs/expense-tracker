import { useState } from 'react';
import { Form, Input } from 'antd';
import { LockOutlined, MailOutlined, UserOutlined } from '@ant-design/icons';
import AuthForm from './AuthForm.jsx';
import PasswordStrength from './PasswordStrength.jsx';

export default function Register({ onSuccess }) {
  const [password, setPassword] = useState('');

  return (
    <AuthForm
      title="Bắt đầu ghi chi tiêu"
      description="Tạo tài khoản là có ngay ví cá nhân và danh mục có sẵn."
      path="/auth/register"
      submitText="Đăng ký"
      onSuccess={onSuccess}
    >
      <Form.Item
        name="name"
        label="Tên của bạn"
        rules={[{ required: true, whitespace: true, message: 'Hãy nhập tên' }]}
      >
        <Input
          prefix={<UserOutlined />}
          autoComplete="name"
          maxLength={50}
          placeholder="Minh An"
        />
      </Form.Item>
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
        validateFirst
        extra={<PasswordStrength password={password} />}
        rules={[
          { required: true, message: 'Hãy nhập mật khẩu' },
          { min: 8, message: 'Mật khẩu cần ít nhất 8 ký tự' },
        ]}
      >
        <Input.Password
          prefix={<LockOutlined />}
          autoComplete="new-password"
          onChange={(event) => setPassword(event.target.value)}
        />
      </Form.Item>
    </AuthForm>
  );
}
