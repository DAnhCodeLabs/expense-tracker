import { Suspense } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { Spin } from 'antd';

// Chỗ hiện trang đang mở. Trang lấy ví đang xem bằng useOutletContext()
export default function PageOutlet({ wallet }) {
  const { pathname } = useLocation();

  return (
    // Từng trang tự có hiệu ứng xuất hiện. Không làm mờ cả trang ở đây nữa:
    // hai lớp mờ chồng nhau làm điện thoại bị giật
    <div key={pathname} className="h-full">
      <Suspense
        fallback={
          <div className="flex h-full items-center justify-center">
            <Spin delay={300} />
          </div>
        }
      >
        <Outlet context={wallet} />
      </Suspense>
    </div>
  );
}
