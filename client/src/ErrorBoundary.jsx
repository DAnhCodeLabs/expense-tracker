import { Component } from 'react';
import { Button, Result } from 'antd';

// Trang bị lỗi khi hiển thị, hoặc không tải được mã của trang: hiện nút tải lại thay vì màn hình trắng.
// React chỉ hỗ trợ việc này bằng class
export default class ErrorBoundary extends Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <Result
        status="warning"
        title="Trang gặp lỗi. Hãy tải lại"
        extra={<Button onClick={() => window.location.reload()}>Tải lại trang</Button>}
      />
    );
  }
}
