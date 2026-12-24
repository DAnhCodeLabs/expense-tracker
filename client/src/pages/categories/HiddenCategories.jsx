import { Button } from 'antd';
import { EyeOutlined } from '@ant-design/icons';

// Các danh mục đang ẩn, nằm dưới lưới danh mục
export default function HiddenCategories({ categories, onShow }) {
  return (
    <section className="shrink-0 animate-rise text-center tall:mt-2">
      <h2 className="mb-2 text-sm text-ink/70">Đã ẩn, chạm để hiện lại</h2>
      <div className="flex max-h-20 flex-wrap justify-center gap-2 overflow-y-auto">
        {categories.map((category) => (
          <Button key={category.id} shape="round" icon={<EyeOutlined />} onClick={() => onShow(category)}>
            {category.name}
          </Button>
        ))}
      </div>
    </section>
  );
}
