import dayjs from 'dayjs';
import { Button, DatePicker } from 'antd';
import { LeftOutlined, RightOutlined } from '@ant-design/icons';

// ahead: được xem trước bao nhiêu tháng so với tháng này
export default function MonthPicker({ month, onChange, ahead = 0 }) {
  const last = dayjs().add(ahead, 'month');

  return (
    <div className="flex items-center gap-1">
      <Button
        type="text"
        shape="circle"
        aria-label="Tháng trước"
        icon={<LeftOutlined />}
        onClick={() => onChange(month.subtract(1, 'month'))}
      />
      <DatePicker
        picker="month"
        aria-label="Chọn tháng"
        value={month}
        format="[Tháng] M, YYYY"
        allowClear={false}
        inputReadOnly
        suffix={null}
        variant="borderless"
        disabledDate={(date) => date.isAfter(last, 'month')}
        onChange={onChange}
        className="w-40 cursor-pointer [&_input]:cursor-pointer [&_input]:text-center [&_input]:text-base! [&_input]:font-semibold"
      />
      <Button
        type="text"
        shape="circle"
        aria-label="Tháng sau"
        icon={<RightOutlined />}
        disabled={!month.isBefore(last, 'month')}
        onClick={() => onChange(month.add(1, 'month'))}
      />
    </div>
  );
}
