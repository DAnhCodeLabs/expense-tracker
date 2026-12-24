import { useState } from 'react';
import { App, Form, Input, Modal, Segmented } from 'antd';
import { api } from '../../utils/api.js';
import { CategoryIcon, ICONS } from '../../components/CategoryIcon.jsx';

const EMPTY = { name: '', type: 'expense', icon: 'other' };

// Hộp thoại dùng chung cho thêm và sửa
export default function CategoryForm({ open, walletId, category, onClose, onSaved }) {
  const [form] = Form.useForm();
  const [saving, setSaving] = useState(false);
  const { message } = App.useApp();
  const isEdit = Boolean(category.id);

  async function submit({ name, icon, type }) {
    setSaving(true);
    try {
      let saved;
      if (isEdit) {
        const body = { name, icon, hidden: category.hidden };
        saved = await api(`/categories/${category.id}`, { method: 'PUT', body });
      } else {
        const body = { walletId, name, icon, type };
        saved = await api('/categories', { method: 'POST', body });
      }
      onSaved(saved);
    } catch (err) {
      // 409: trùng tên. Báo ngay dưới ô nhập tên
      if (err.status === 409) form.setFields([{ name: 'name', errors: [err.message] }]);
      else message.error(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open={open}
      title={<span className="block text-center">{isEdit ? 'Sửa danh mục' : 'Thêm danh mục'}</span>}
      okText={isEdit ? 'Lưu' : 'Thêm'}
      cancelText="Hủy"
      centered
      width={420}
      destroyOnHidden
      // Đặt con trỏ khi hộp thoại đã mở hẳn. autoFocus không chạy với người tắt hiệu ứng
      afterOpenChange={(isOpen) => isOpen && form.getFieldInstance('name')?.focus()}
      confirmLoading={saving}
      // Hai nút rộng bằng nhau, dễ bấm trên điện thoại
      // Nút Lưu nằm ngoài form nên phải chỉ rõ form. Nhờ vậy khi đang gửi, nhấn Enter không gửi thêm
      okButtonProps={{
        size: 'large',
        className: 'flex-1',
        htmlType: 'submit',
        form: 'category-form',
      }}
      cancelButtonProps={{ size: 'large', className: 'flex-1' }}
      styles={{ footer: { display: 'flex' } }}
      onCancel={onClose}
    >
      <Form
        id="category-form"
        form={form}
        layout="vertical"
        requiredMark={false}
        validateTrigger="onSubmit"
        initialValues={{ ...EMPTY, ...category }}
        onFinish={submit}
      >
        <Form.Item noStyle dependencies={['icon', 'name', 'type']}>
          {({ getFieldsValue }) => <Preview {...getFieldsValue(['icon', 'name', 'type'])} />}
        </Form.Item>

        {/* Không cho đổi loại khi sửa, vì các khoản cũ sẽ bị tính sai */}
        <Form.Item name="type" hidden={isEdit} className="mb-4!">
          <Segmented
            block
            options={[
              { value: 'expense', label: 'Khoản chi' },
              { value: 'income', label: 'Khoản thu' },
            ]}
          />
        </Form.Item>

        <Form.Item
          name="name"
          label="Tên"
          normalize={(value) => value.trimStart()}
          rules={[{ required: true, whitespace: true, message: 'Hãy nhập tên danh mục' }]}
        >
          <Input size="large" maxLength={30} showCount placeholder="Trà sữa" />
        </Form.Item>

        <Form.Item name="icon" label="Biểu tượng" className="mb-2!">
          <IconPicker />
        </Form.Item>
      </Form>
    </Modal>
  );
}

function Preview({ icon, name, type }) {
  return (
    <div className="mt-4 mb-4 flex flex-col items-center gap-2">
      {/* key đổi theo biểu tượng để hiệu ứng nảy lên chạy lại mỗi lần chọn */}
      <CategoryIcon key={icon} icon={icon} type={type} className="size-16 animate-pop text-3xl" />
      <span className="max-w-full truncate font-semibold">{name || 'Tên danh mục'}</span>
    </div>
  );
}

// value và onChange do Form.Item truyền vào
function IconPicker({ value, onChange }) {
  return (
    <div role="radiogroup" aria-label="Biểu tượng" className="grid grid-cols-8 gap-1.5">
      {Object.entries(ICONS).map(([key, { label, Icon }]) => (
        <label key={key} title={label} className="cursor-pointer">
          <input
            type="radio"
            name="icon"
            aria-label={label}
            checked={value === key}
            onChange={() => onChange(key)}
            className="peer sr-only"
          />
          <span className="flex aspect-square items-center justify-center rounded-xl text-lg text-ink/70 transition peer-checked:bg-note peer-checked:text-white peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-note hover:bg-ink/6">
            <Icon />
          </span>
        </label>
      ))}
    </div>
  );
}
