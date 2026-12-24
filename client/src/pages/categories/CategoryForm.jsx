import { useState } from 'react';
import { App, Form, Input, Segmented } from 'antd';
import FormModal from '../../components/FormModal.jsx';
import { api } from '../../utils/api.js';
import { CategoryIcon, ICONS } from '../../components/CategoryIcon.jsx';

const EMPTY = { name: '', type: 'expense', icon: 'other' };

// Hộp thoại dùng chung cho thêm và sửa
export default function CategoryForm({ open, walletId, category, canChooseType, onClose, onSaved }) {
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
    <FormModal
      open={open}
      title={isEdit ? 'Sửa danh mục' : 'Thêm danh mục'}
      okText={isEdit ? 'Lưu' : 'Thêm'}
      form={form}
      formId="category-form"
      focusField="name"
      saving={saving}
      onClose={onClose}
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
        <Form.Item name="type" hidden={!canChooseType} className="mb-4!">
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
    </FormModal>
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
