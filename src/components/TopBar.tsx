import { useState } from 'react';
import { Brain, History, Library, Menu, MessageSquareText, Moon, Settings, Sun, UserRound, X } from 'lucide-react';
import type { PageKey } from '../types';
import { useApp } from '../store';
import { activeProvider, isCooling, quotaColor, remaining } from '../lib/quota';
import { cx } from '../lib/utils';

const NAV: { key: PageKey; label: string; icon: typeof Brain }[] = [
  { key: 'chat', label: 'Trực chat', icon: MessageSquareText },
  { key: 'brain', label: 'Trí tuệ AI', icon: Brain },
  { key: 'history', label: 'Lịch sử', icon: History },
  { key: 'templates', label: 'Kho mẫu', icon: Library },
  { key: 'settings', label: 'Cài đặt', icon: Settings },
];

function QuotaMeter({ className, onClick }: { className?: string; onClick: () => void }) {
  const { ws, now } = useApp();
  const p = activeProvider(ws.providers, now);
  if (!p) return null;
  const left = remaining(p, now);
  const ratio = p.limit > 0 ? left / p.limit : 0;
  const note = !p.apiKey.trim() ? 'Chưa có Key' : isCooling(p, now) ? 'Tạm nghỉ' : `Còn ${left}/${p.limit} ${p.window === 'day' ? 'ngày' : 'phút'}`;
  return (
    <button onClick={onClick} className={cx('flex-col gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-left dark:border-slate-700', className)} title="Hạn mức API đang chạy">
      <span className="flex items-center justify-between gap-3 whitespace-nowrap text-xs">
        <b>{p.name}</b>
        <span className="text-slate-500 dark:text-slate-400">{note}</span>
      </span>
      <span className="block h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
        <span
          className={cx('block h-full', !p.apiKey.trim() ? 'bg-slate-400' : isCooling(p, now) ? 'bg-rose-500' : quotaColor(ratio))}
          style={{ width: `${isCooling(p, now) ? 100 : Math.round(ratio * 100)}%` }}
        />
      </span>
    </button>
  );
}

function Avatar({ size = 28 }: { size?: number }) {
  const { account } = useApp();
  if (account?.avatar) return <img src={account.avatar} alt="" width={size} height={size} className="rounded-full object-cover" style={{ width: size, height: size }} />;
  return (
    <span className="flex shrink-0 items-center justify-center rounded-full bg-indigo-600 text-xs font-bold text-white" style={{ width: size, height: size }}>
      {account ? account.name.slice(0, 1).toUpperCase() : <UserRound size={16} />}
    </span>
  );
}

export default function TopBar() {
  const { page, settingsTab, go, account, dark, toggleDark } = useApp();
  const [open, setOpen] = useState(false);
  const nav = (key: PageKey, tab?: 'api' | 'account') => {
    go(key, tab);
    setOpen(false);
  };
  const isActive = (key: PageKey) => page === key && !(key === 'settings' && settingsTab === 'account');

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
      <div className="mx-auto flex h-14 max-w-[1600px] items-center gap-2 px-3 sm:px-4">
        <button className="btn btn-icon xl:hidden" onClick={() => setOpen(!open)} aria-expanded={open} aria-label="Mở menu">
          {open ? <X size={18} /> : <Menu size={18} />}
        </button>
        <button className="flex shrink-0 items-center gap-2 font-bold" onClick={() => nav('chat')}>
          <img src="/favicon.svg" alt="" className="hidden h-7 w-7 min-[380px]:block" />
          <span className="whitespace-nowrap">
            ChatPro <span className="text-indigo-600 dark:text-indigo-400">CSKH</span>
          </span>
        </button>

        <nav className="mx-auto hidden gap-1 xl:flex" aria-label="Điều hướng chính">
          {NAV.map(({ key, label, icon: Icon }) => (
            <button
              key={key}
              onClick={() => nav(key, key === 'settings' ? 'api' : undefined)}
              aria-current={isActive(key) ? 'page' : undefined}
              className={cx(
                'flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-sm font-medium',
                isActive(key) ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800',
              )}
            >
              <Icon size={15} />
              {label}
            </button>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-2 xl:ml-0">
          <QuotaMeter className="hidden min-w-[13rem] md:flex" onClick={() => nav('settings', 'api')} />
          {account && (
            <button className="btn gap-2 py-1 pl-1" onClick={() => nav('settings', 'account')} aria-label="Hồ sơ nhân viên">
              <Avatar />
              <span className="hidden whitespace-nowrap sm:inline">{account.name}</span>
            </button>
          )}
          <button className="btn btn-icon" onClick={toggleDark} aria-label={dark ? 'Chuyển sang chế độ sáng' : 'Chuyển sang chế độ tối'}>
            {dark ? <Sun size={18} /> : <Moon size={18} />}
          </button>
        </div>
      </div>

      {open && (
        <div className="absolute inset-x-0 top-14 max-h-[calc(100vh-3.5rem)] space-y-3 overflow-auto border-b border-slate-200 bg-white p-3 shadow-lg xl:hidden dark:border-slate-800 dark:bg-slate-900">
          <section>
            <p className="label">Không gian làm việc</p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
              {NAV.map(({ key, label, icon: Icon }) => (
                <button key={key} onClick={() => nav(key, key === 'settings' ? 'api' : undefined)} className={cx('btn justify-start py-2.5 sm:justify-center', isActive(key) && 'btn-primary')}>
                  <Icon size={16} />
                  {label}
                </button>
              ))}
            </div>
          </section>
          <section className="border-t border-slate-200 pt-3 dark:border-slate-800">
            <p className="label">Tài khoản + Hạn mức API</p>
            <div className="flex flex-col gap-2 sm:flex-row">
              <button className="btn flex-1 justify-start py-2" onClick={() => nav('settings', 'account')}>
                <Avatar />
                {account ? account.name : 'Đăng nhập'}
              </button>
              <QuotaMeter className="flex flex-1 py-2" onClick={() => nav('settings', 'api')} />
            </div>
          </section>
        </div>
      )}
    </header>
  );
}
