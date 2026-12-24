import { Dropdown } from 'antd';
import { DeleteOutlined, EditOutlined, EyeInvisibleOutlined, PlusOutlined } from '@ant-design/icons';
import { CategoryIcon } from '../../components/CategoryIcon.jsx';

const TILE =
  'group flex h-full w-full cursor-pointer flex-col items-center gap-2 rounded-2xl border-2 px-1 py-1.5 text-sm transition duration-300 focus-visible:outline-2 focus-visible:outline-note active:scale-95 roomy:py-3 sm:gap-3 sm:rounded-3xl sm:py-5! sm:text-base';
const TILE_ICON =
  'size-12 text-2xl duration-300 group-hover:scale-110 sm:size-16 sm:text-3xl';

// Một ô danh mục. Chạm vào thì mở menu sửa, ẩn, xóa
export function CategoryTile({ category, isReadOnly, onEdit, onHide, onRemove }) {
  const items = [
    { key: 'edit', label: 'Sửa', icon: <EditOutlined />, onClick: onEdit },
    { key: 'hide', label: 'Ẩn', icon: <EyeInvisibleOutlined />, onClick: onHide },
    { type: 'divider' },
    { key: 'remove', label: 'Xóa', icon: <DeleteOutlined />, danger: true, onClick: onRemove },
  ];

  return (
    <Dropdown disabled={isReadOnly} menu={{ items }} trigger={['click']} placement="bottom">
      <button
        type="button"
        className={`${TILE} border-transparent bg-white shadow-sm ring-1 ring-ink/5 hover:-translate-y-1 hover:shadow-lg hover:shadow-ink/10`}
      >
        <CategoryIcon icon={category.icon} type={category.type} className={TILE_ICON} />
        <span className="line-clamp-2 w-full text-balance wrap-anywhere">{category.name}</span>
      </button>
    </Dropdown>
  );
}

// Ô cuối cùng, để thêm danh mục mới
export function AddTile({ onClick }) {
  return (
    <button type="button" onClick={onClick} className={`${TILE} border-dashed border-ink/20 text-ink/70 hover:border-note hover:text-note`}>
      <span
        aria-hidden="true"
        className={`flex items-center justify-center transition ${TILE_ICON}`}
      >
        <PlusOutlined className="transition-transform duration-300 group-hover:rotate-90" />
      </span>
      Thêm
    </button>
  );
}
