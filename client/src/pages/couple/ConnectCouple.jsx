import { useState } from 'react';
import { App, Button, Input } from 'antd';
import { CopyOutlined, HeartFilled } from '@ant-design/icons';
import BanknoteCard from '../../components/BanknoteCard.jsx';
import Panel from '../../components/Panel.jsx';
import { api } from '../../utils/api.js';

const CODE_LENGTH = 6;

// Kết nối hai người. wallet là null khi chưa tạo ví, có inviteCode khi đang chờ người kia
export default function ConnectCouple({ wallet, onChanged }) {
  // Việc đang gửi: 'create', 'join', 'cancel' hoặc rỗng
  const [sending, setSending] = useState('');
  const { message } = App.useApp();

  async function send(action, path, body) {
    setSending(action);
    try {
      await api(path, { method: 'POST', body });
      await onChanged();
      if (action === 'join') message.success('Đã kết nối. Từ giờ hai bạn dùng chung ví này');
    } catch (err) {
      message.error(err.message);
    } finally {
      setSending('');
    }
  }

  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto flex min-h-full max-w-2xl flex-col justify-center gap-3 px-3 py-3 sm:px-8 tall:gap-4 tall:py-6">
        <title>Kết nối | Quản lý chi tiêu</title>

        <BanknoteCard label="Ví đôi" tone="couple">
          <Rings isConnecting={Boolean(wallet)} />
          <h1 className="mt-2 text-xl font-semibold text-balance sm:text-2xl">
            {wallet ? 'Đang chờ người ấy' : 'Mở ví chung cho hai người'}
          </h1>
          <p className="mx-auto mt-1 max-w-md text-sm text-balance text-white/80">
            {wallet
              ? 'Gửi mã bên dưới cho người ấy. Trang này tự chuyển khi hai bạn đã kết nối.'
              : 'Cùng ghi khoản chi chung, ứng dụng tự tính ai cần gửi ai. Ví cá nhân vẫn chỉ mình bạn xem được.'}
          </p>
        </BanknoteCard>

        {wallet ? (
          <InviteCode
            code={wallet.inviteCode}
            isCanceling={sending === 'cancel'}
            onCancel={() => send('cancel', `/wallets/${wallet.id}/leave`)}
          />
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 tall:gap-4">
            <Panel title="Mời người ấy" order={1}>
              <p className="mb-3 flex-1 text-sm text-ink/70">Tạo ví chung và nhận một mã mời để gửi đi.</p>
              <Button
                type="primary"
                size="large"
                block
                loading={sending === 'create'}
                disabled={Boolean(sending)}
                onClick={() => send('create', '/wallets')}
              >
                Tạo ví chung
              </Button>
            </Panel>
            <Panel title="Tôi có mã mời" order={2}>
              <JoinForm isSending={sending === 'join'} onSubmit={(code) => send('join', '/wallets/join', { code })} />
            </Panel>
          </div>
        )}
      </div>
    </div>
  );
}

// Hai vòng tròn của logo: đang chờ thì tiến lại gần nhau
function Rings({ isConnecting }) {
  return (
    <div aria-hidden="true" className="flex justify-center">
      <span className="size-12 rounded-full bg-sky-400" />
      <span
        className={`flex size-12 items-center justify-center rounded-full bg-partner/85 text-lg transition-[margin] duration-700 ${isConnecting ? '-ml-5' : 'ml-1'}`}
      >
        <HeartFilled className={isConnecting ? 'animate-pulse' : ''} />
      </span>
    </div>
  );
}

function InviteCode({ code, isCanceling, onCancel }) {
  const { message } = App.useApp();

  async function copy() {
    try {
      await navigator.clipboard.writeText(code);
      message.success('Đã chép mã mời');
    } catch {
      // Trình duyệt chỉ cho chép khi địa chỉ là https hoặc localhost
      message.info(`Hãy tự chép mã: ${code}`);
    }
  }

  return (
    <Panel title="Mã mời của bạn" order={1}>
      <p
        aria-label={`Mã mời ${code}`}
        className="flex justify-center gap-1.5 py-2 text-2xl font-semibold sm:gap-2 sm:text-3xl"
      >
        {[...code].map((letter, index) => (
          <span
            key={index}
            aria-hidden="true"
            className="flex h-14 w-10 animate-pop items-center justify-center rounded-xl bg-note/10 text-note sm:w-12"
            style={{ animationDelay: `${index * 60}ms` }}
          >
            {letter}
          </span>
        ))}
      </p>
      <p className="mt-1 mb-4 text-center text-sm text-ink/70">Mã chỉ dùng được một lần.</p>
      <div className="flex gap-2">
        <Button size="large" className="flex-1" loading={isCanceling} onClick={onCancel}>
          Hủy lời mời
        </Button>
        <Button type="primary" size="large" className="flex-1" icon={<CopyOutlined />} onClick={copy}>
          Chép mã
        </Button>
      </div>
    </Panel>
  );
}

function JoinForm({ isSending, onSubmit }) {
  const [code, setCode] = useState('');

  function submit(event) {
    event.preventDefault();
    onSubmit(code);
  }

  return (
    <form onSubmit={submit} className="flex flex-1 flex-col justify-end gap-3">
      <Input
        size="large"
        aria-label="Mã mời"
        placeholder="Nhập mã 6 ký tự"
        autoComplete="off"
        value={code}
        // Gõ chữ thường hay dán kèm dấu cách vẫn nhận. Bỏ dấu cách trước rồi mới cắt 6 ký tự
        onChange={(event) => setCode(event.target.value.replace(/\s/g, '').toUpperCase().slice(0, CODE_LENGTH))}
        className="text-center! font-semibold tracking-widest placeholder:font-normal placeholder:tracking-normal"
      />
      <Button size="large" block htmlType="submit" loading={isSending} disabled={code.length < CODE_LENGTH}>
        Kết nối
      </Button>
    </form>
  );
}
