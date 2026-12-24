import { Button, Form, InputNumber } from 'antd';
import { formatMoney } from '../utils/format.js';

const MAX_AMOUNT = 999_999_999_999;

// Ô nhập số tiền cỡ lớn kèm gợi ý, dùng trong form. Tên trường là amount
export default function MoneyField({ form, label, min = 1, max = MAX_AMOUNT }) {
  return (
    <>
      <Form.Item
        name="amount"
        rules={[{ required: true, message: 'Hãy nhập số tiền' }]}
        className="mb-0! text-center"
      >
        <InputNumber
          aria-label={label}
          placeholder="0"
          inputMode="numeric"
          controls={false}
          min={min}
          max={max}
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
      <AmountHints form={form} max={max} />
    </>
  );
}

// Gõ 50 thì gợi ý 50.000đ, 500.000đ, 5.000.000đ để khỏi gõ nhiều số 0
function AmountHints({ form, max }) {
  const amount = Form.useWatch('amount', form);
  const hints = amount > 0 && amount < 1000 ? [1000, 10000, 100000].map((times) => amount * times).filter((hint) => hint <= max) : [];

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
