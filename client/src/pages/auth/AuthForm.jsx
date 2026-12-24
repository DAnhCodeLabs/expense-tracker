import { useState } from 'react';
import { Alert, Button, Form } from 'antd';
import { api } from '../../utils/api.js';

// Phần giống nhau của hai trang: gửi form, hiện lỗi, trạng thái đang gửi
export default function AuthForm({ title, description, path, submitText, onSuccess, children }) {
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  // Chỉ báo lỗi sau lần gửi đầu tiên, để không làm phiền khi người dùng còn đang gõ
  const [submitted, setSubmitted] = useState(false);

  async function submit(values) {
    setError('');
    setLoading(true);
    try {
      onSuccess(await api(path, { method: 'POST', body: values }));
    } catch (err) {
      setError(err.message);
      setLoading(false);
    }
  }

  return (
    <>
      <title>{`${submitText} | Quản lý chi tiêu`}</title>

      {/* Màn hình thấp: thông báo lỗi thay chỗ tiêu đề để trang không dài thêm */}
      <header className={`mb-4 animate-rise text-center ${error ? 'hidden tall:block' : ''}`}>
        <h1 className="text-2xl font-semibold text-balance">{title}</h1>
        <p className="mt-1 hidden text-balance text-ink/70 tall:block">{description}</p>
      </header>

      <div className="animate-rise [animation-delay:80ms]">
        {error && <Alert type="error" showIcon title={error} className="mb-3 motion-safe:animate-shake" />}
        <Form
          layout="vertical"
          size="large"
          // Tắt thông báo lỗi riêng của trình duyệt, chỉ dùng thông báo tiếng Việt của mình
          noValidate
          requiredMark={false}
          validateTrigger={submitted ? 'onChange' : 'onSubmit'}
          onFinish={submit}
          onFinishFailed={() => setSubmitted(true)}
          className="[&_.ant-form-item-label]:pb-1 [&_.ant-input-prefix]:me-2 [&_label]:h-auto [&_label]:font-semibold"
        >
          {children}
          <Button type="primary" htmlType="submit" block loading={loading} className="font-semibold">
            {submitText}
          </Button>
        </Form>
      </div>
    </>
  );
}
