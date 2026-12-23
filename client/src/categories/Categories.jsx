import { useEffect, useState } from 'react';
import { flushSync } from 'react-dom';
import { App, Button, Dropdown, Result, Segmented, Skeleton } from 'antd';
import {
  DeleteOutlined,
  EditOutlined,
  EyeInvisibleOutlined,
  EyeOutlined,
  PlusOutlined,
} from '@ant-design/icons';
import { api } from '../api.js';
import CategoryForm from './CategoryForm.jsx';
import { CategoryIcon } from './icons.jsx';

// Cao tối thiểu bằng 2 hàng, để tiêu đề không nhảy khi chuyển giữa khoản chi và khoản thu
const GRID = 'grid min-h-48 grid-cols-4 content-start gap-2 roomy:min-h-57 sm:min-h-85! sm:gap-5';

export default function Categories() {
  const [walletId, setWalletId] = useState();
  // undefined: đang tải
  const [categories, setCategories] = useState();
  const [loadError, setLoadError] = useState('');
  const [type, setType] = useState('expense');
  // Hộp thoại thêm, sửa. key tăng mỗi lần mở để form luôn mới, không lẫn giá trị của lần trước
  const [form, setForm] = useState({ key: 0, open: false, category: {} });
  const { message, modal } = App.useApp();

  async function load() {
    setLoadError('');
    try {
      const wallets = await api('/wallets');
      const { id } = wallets.find((wallet) => wallet.type === 'personal');
      setWalletId(id);
      setCategories(await api(`/categories?walletId=${id}`));
    } catch (err) {
      setLoadError(err.message);
    }
  }
  useEffect(() => {
    load();
  }, []);

  // category có id là sửa, chỉ có type là thêm mới
  function openForm(category) {
    setForm(({ key }) => ({ key: key + 1, open: true, category }));
  }

  function closeForm() {
    setForm((current) => ({ ...current, open: false }));
  }

  function save(category) {
    closeForm();
    setType(category.type);
    withTransition(() =>
      setCategories((current) =>
        current.some((item) => item.id === category.id)
          ? current.map((item) => (item.id === category.id ? category : item))
          : [...current, category],
      ),
    );
  }

  async function setHidden(category, hidden) {
    try {
      const body = { name: category.name, icon: category.icon, hidden };
      save(await api(`/categories/${category.id}`, { method: 'PUT', body }));
      message.success(hidden ? `Đã ẩn "${category.name}"` : `Đã hiện lại "${category.name}"`);
    } catch (err) {
      message.error(err.message);
    }
  }

  async function remove(category) {
    try {
      await api(`/categories/${category.id}`, { method: 'DELETE' });
      withTransition(() =>
        setCategories((current) => current.filter((item) => item.id !== category.id)),
      );
      message.success(`Đã xóa "${category.name}"`);
    } catch (err) {
      if (err.status !== 409) return message.error(err.message);
      modal.confirm({
        title: err.message,
        content: 'Bạn có thể ẩn đi. Giao dịch cũ vẫn giữ nguyên và báo cáo không bị sai.',
        okText: 'Ẩn danh mục',
        cancelText: 'Để sau',
        centered: true,
        onOk: () => setHidden(category, true),
      });
    }
  }

  function confirmRemove(category) {
    modal.confirm({
      title: `Xóa "${category.name}"?`,
      content: 'Xóa rồi thì không lấy lại được.',
      okText: 'Xóa',
      okButtonProps: { danger: true },
      cancelText: 'Giữ lại',
      centered: true,
      // Không trả về promise: đóng hộp thoại này trước khi có thể mở hộp thoại báo lỗi
      onOk: () => void remove(category),
    });
  }

  const inType = categories?.filter((item) => item.type === type) ?? [];
  const visible = inType.filter((item) => !item.hidden);
  const hidden = inType.filter((item) => item.hidden);

  return (
    <div className="mx-auto flex h-full max-w-4xl flex-col justify-center px-3 py-4 sm:px-8 md:py-6">
      <title>Danh mục | Quản lý chi tiêu</title>

      <header className="text-center">
        <h1 className="text-2xl font-semibold md:text-3xl">Danh mục</h1>
        <p className="mt-1 text-balance text-ink/70">Chạm vào một danh mục để sửa, ẩn hoặc xóa.</p>
      </header>

      <Segmented
        block
        size="large"
        value={type}
        onChange={setType}
        options={[
          { value: 'expense', label: 'Khoản chi' },
          { value: 'income', label: 'Khoản thu' },
        ]}
        className="mx-auto my-4 w-full max-w-sm shrink-0 tall:md:my-8"
      />

      {/* Chỉ phần này cuộn khi có quá nhiều danh mục */}
      <div className="-mx-3 min-h-0 overflow-y-auto px-3 pt-2 pb-5">
          {loadError && (
            <Result
              status="warning"
              title={loadError}
              extra={<Button onClick={load}>Tải lại</Button>}
            />
          )}
          {!loadError && !categories && <LoadingGrid />}
          {!loadError && categories && (
            <ul key={type} className={GRID}>
              {visible.map((category, index) => (
                <li
                  key={category.id}
                  className="min-w-0 animate-pop"
                  style={{
                    animationDelay: `${index * 40}ms`,
                    viewTransitionName: `category-${category.id}`,
                  }}
                >
                  <CategoryTile
                    category={category}
                    onEdit={() => openForm(category)}
                    onHide={() => setHidden(category, true)}
                    onRemove={() => confirmRemove(category)}
                  />
                </li>
              ))}
              <li
                className="animate-pop"
                style={{
                  animationDelay: `${visible.length * 40}ms`,
                  viewTransitionName: 'category-add',
                }}
              >
                <AddTile onClick={() => openForm({ type })} />
              </li>
            </ul>
          )}
      </div>

      {hidden.length > 0 && <HiddenList categories={hidden} onShow={(item) => setHidden(item, false)} />}

      <CategoryForm
        key={form.key}
        open={form.open}
        walletId={walletId}
        category={form.category}
        onClose={closeForm}
        onSaved={save}
      />
    </div>
  );
}

const TILE =
  'group flex h-full w-full cursor-pointer flex-col items-center gap-2 rounded-2xl border-2 px-1 py-1.5 text-sm transition duration-300 focus-visible:outline-2 focus-visible:outline-note active:scale-95 roomy:py-3 sm:gap-3 sm:rounded-3xl sm:py-5! sm:text-base';
const TILE_ICON =
  'size-12 text-2xl duration-300 group-hover:scale-110 sm:size-16 sm:text-3xl';

function CategoryTile({ category, onEdit, onHide, onRemove }) {
  const items = [
    { key: 'edit', label: 'Sửa', icon: <EditOutlined />, onClick: onEdit },
    { key: 'hide', label: 'Ẩn', icon: <EyeInvisibleOutlined />, onClick: onHide },
    { type: 'divider' },
    { key: 'remove', label: 'Xóa', icon: <DeleteOutlined />, danger: true, onClick: onRemove },
  ];

  return (
    <Dropdown menu={{ items }} trigger={['click']} placement="bottom">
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

function AddTile({ onClick }) {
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

function HiddenList({ categories, onShow }) {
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

function LoadingGrid() {
  return (
    <div aria-label="Đang tải danh mục" className={GRID}>
      {Array.from({ length: 8 }, (_, index) => (
        <div key={index} className="flex flex-col items-center gap-3 rounded-2xl bg-white py-3 sm:rounded-3xl sm:py-6">
          <Skeleton.Avatar active shape="square" size={48} />
          <Skeleton.Input active size="small" className="w-12! min-w-0!" />
        </div>
      ))}
    </div>
  );
}

// Các ô tự trượt tới chỗ mới khi thêm, ẩn, xóa. Trình duyệt không hỗ trợ thì đổi ngay
function withTransition(change) {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!document.startViewTransition || reduced) return change();
  document.startViewTransition(() => flushSync(change));
}
