import dayjs from 'dayjs';
import { DatePicker, Form } from 'antd';

// Ô chọn ngày trong form, không chọn được ngày tương lai. Tên trường là date
export default function DateField() {
  return (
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
  );
}
