import { Alert } from 'antd';

export default function ReadOnlyNotice({ partnerName }) {
  return (
    <Alert
      type="info"
      showIcon
      title={`${partnerName} đã rời ví. Bạn chỉ xem lại được, không ghi thêm.`}
      className="shrink-0 animate-rise"
    />
  );
}
