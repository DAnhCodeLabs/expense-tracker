import { Skeleton } from 'antd';

// Khung xám hiện tạm trong lúc tải một danh sách
export default function LoadingRows() {
  return (
    <div className="animate-late space-y-5 p-6">
      {[1, 2, 3, 4].map((row) => (
        <Skeleton key={row} active avatar={{ shape: 'square' }} title={false} paragraph={{ rows: 2 }} />
      ))}
    </div>
  );
}
