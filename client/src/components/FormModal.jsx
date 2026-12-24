import { Modal } from 'antd';

// Hộp thoại chứa một form, có nút Hủy và nút gửi rộng bằng nhau cho dễ bấm trên điện thoại.
// formId phải trùng với id của form bên trong. focusField: ô được đặt con trỏ khi mở
export default function FormModal({ open, title, okText, form, formId, focusField, saving, onClose, children }) {
  return (
    <Modal
      open={open}
      title={<span className="block text-center">{title}</span>}
      okText={okText}
      cancelText="Hủy"
      centered
      width={420}
      destroyOnHidden
      // Đặt con trỏ khi hộp thoại đã mở hẳn. autoFocus không chạy với người tắt hiệu ứng
      afterOpenChange={(isOpen) => isOpen && form.getFieldInstance(focusField)?.focus()}
      confirmLoading={saving}
      // Nút gửi nằm ngoài form nên phải chỉ rõ form. Nhờ vậy khi đang gửi, nhấn Enter không gửi thêm
      okButtonProps={{ size: 'large', className: 'flex-1', htmlType: 'submit', form: formId }}
      cancelButtonProps={{ size: 'large', className: 'flex-1' }}
      styles={{ footer: { display: 'flex' } }}
      onCancel={onClose}
    >
      {children}
    </Modal>
  );
}
