import { useState } from 'react';
import { Form, Input } from 'antd';
import { LockOutlined, MailOutlined, UserOutlined } from '@ant-design/icons';
import AuthForm from './AuthForm.jsx';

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

const LEVELS = [
  { text: 'Ít nhất 8 ký tự', color: '' },
  { text: 'Mật khẩu yếu', color: 'bg-red-500' },
  { text: 'Mật khẩu khá', color: 'bg-gold' },
  { text: 'Mật khẩu mạnh', color: 'bg-emerald-600' },
];

function PasswordStrength({ password }) {
  const level = getStrength(password);

  return (
    <>
      <div aria-hidden="true" className="mt-1.5 grid grid-cols-3 gap-1.5">
        {[1, 2, 3].map((step) => (
          <span
            key={step}
            className={`h-1 rounded-full transition-colors duration-300 ${step <= level ? LEVELS[level].color : 'bg-ink/10'}`}
          />
        ))}
      </div>
      {/* Nằm cùng hàng với nhãn "Mật khẩu" để không làm form dài thêm */}
      <p aria-live="polite" className="absolute -top-6.5 right-0 text-sm">
        {LEVELS[level].text}
      </p>
    </>
  );
}

// 0: chưa đủ 8 ký tự. Sau đó cộng điểm khi dài hơn và khi trộn nhiều loại ký tự
function getStrength(password) {
  if (password.length < 8) return 0;
  const hasLetter = /\p{L}/u.test(password);
  const hasOther = /[^\p{L}]/u.test(password); // số, dấu câu, khoảng trắng...

  let strength = 1;
  if (password.length >= 12) strength += 1;
  if (hasLetter && hasOther) strength += 1;
  return strength;
}
