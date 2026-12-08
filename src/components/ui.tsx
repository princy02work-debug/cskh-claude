import { useState, type ReactNode } from 'react';
import { AlertTriangle, Check, Copy, Eye, EyeOff, Lock, X } from 'lucide-react';
import type { LangTag, Mode } from '../types';
import { useApp } from '../store';
import { cx } from '../lib/utils';

export const MODE = {
  rewrite: {
    label: 'Viết lại từ câu nháp',
    tab: 'Nhân viên → Khách',
    border: 'border-l-indigo-500 dark:border-l-indigo-500',
    badge: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-300',
    solid: 'bg-indigo-600 border-indigo-600 text-white hover:bg-indigo-700 dark:bg-indigo-600 dark:border-indigo-500 dark:text-white dark:hover:bg-indigo-500',
  },
  reply: {
    label: 'Đề xuất trả lời khách',
    tab: 'Khách → Đề xuất',
    border: 'border-l-teal-500 dark:border-l-teal-500',
    badge: 'bg-teal-100 text-teal-800 dark:bg-teal-950 dark:text-teal-300',
    solid: 'bg-teal-700 border-teal-700 text-white hover:bg-teal-800 dark:bg-teal-700 dark:border-teal-600 dark:text-white dark:hover:bg-teal-600',
  },
} satisfies Record<Mode, Record<string, string>>;

export const ModeBadge = ({ mode }: { mode: Mode }) => (
  <span className={cx('rounded-md px-2 py-0.5 text-xs font-semibold', MODE[mode].badge)}>{MODE[mode].label}</span>
);

export const LangBadge = ({ lang }: { lang: LangTag }) => (
  <span
    className="inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-xs font-semibold"
    style={{ borderColor: `${lang.color}66`, backgroundColor: `${lang.color}18` }}
  >
    <span className="h-2 w-2 rounded-full" style={{ backgroundColor: lang.color }} />
    {lang.name}
  </span>
);

export function CopyButton({ text, onCopied, compact }: { text: string; onCopied?: () => void; compact?: boolean }) {
  const { copy } = useApp();
  const [done, setDone] = useState(false);
  return (
    <button
      className={cx('btn', compact && 'btn-icon')}
      title="Sao chép"
      aria-label={compact ? 'Sao chép' : undefined}
      onClick={async () => {
        if (await copy(text)) {
          setDone(true);
          setTimeout(() => setDone(false), 1500);
          onCopied?.();
        }
      }}
    >
      {done ? <Check size={15} className="text-emerald-600" /> : <Copy size={15} />}
      {!compact && (done ? 'Đã chép' : 'Copy')}
    </button>
  );
}

export const LangWarning = ({ issues }: { issues: string[] }) =>
  issues.length ? (
    <p role="alert" className="mt-2 flex items-start gap-1.5 rounded-lg bg-amber-100 px-2.5 py-1.5 text-xs font-medium text-amber-900 dark:bg-amber-950 dark:text-amber-200">
      <AlertTriangle size={14} className="mt-0.5 shrink-0" />
      Vi phạm ngôn ngữ: {issues.join(', ')}. Kiểm tra kỹ trước khi gửi hoặc tạo lại.
    </p>
  ) : null;

export function Switch({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      role="switch"
      aria-checked={checked}
      aria-label={label}
      title={label}
      onClick={() => onChange(!checked)}
      className={cx('relative h-5 w-9 shrink-0 rounded-full', checked ? 'bg-emerald-600' : 'bg-slate-300 dark:bg-slate-700')}
    >
      <span className={cx('absolute top-0.5 h-4 w-4 rounded-full bg-white', checked ? 'left-[18px]' : 'left-0.5')} />
    </button>
  );
}

export const LockedRule = () => (
  <div className="flex items-start gap-2 rounded-lg border border-slate-300 bg-slate-50 p-3 text-sm dark:border-slate-700 dark:bg-slate-800/50">
    <Lock size={16} className="mt-0.5 shrink-0" />
    <p>
      <b>Ràng buộc ngôn ngữ cứng — luôn bật.</b> Câu gửi khách và đoạn chat bổ sung phải thuần 100% ngôn ngữ đích, không dính tiếng Việt, tiếng Trung hay pha trộn
      ngôn ngữ khác. Hệ thống tự kiểm tra và cảnh báo khi đầu ra vi phạm.
    </p>
  </div>
);

export function SecretInput({ value, onChange, placeholder, autoComplete = 'off', id }: { value: string; onChange: (v: string) => void; placeholder?: string; autoComplete?: string; id?: string }) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <input
        id={id}
        className="input pr-10"
        type={show ? 'text' : 'password'}
        value={value}
        placeholder={placeholder}
        aria-label={placeholder}
        autoComplete={autoComplete}
        spellCheck={false}
        onChange={(e) => onChange(e.target.value)}
      />
      <button type="button" className="absolute inset-y-0 right-0 px-3 text-slate-500" onClick={() => setShow(!show)} aria-label={show ? 'Ẩn' : 'Hiện'}>
        {show ? <EyeOff size={16} /> : <Eye size={16} />}
      </button>
    </div>
  );
}

/** Nút xóa cần bấm lần hai để xác nhận. */
export function ConfirmButton({ onConfirm, children, className, title, disabled }: { onConfirm: () => void; children: ReactNode; className?: string; title?: string; disabled?: boolean }) {
  const [armed, setArmed] = useState(false);
  return (
    <button
      className={cx('btn btn-danger', className)}
      title={title}
      aria-label={title}
      disabled={disabled}
      onBlur={() => setArmed(false)}
      onClick={() => {
        if (armed) {
          setArmed(false);
          onConfirm();
        } else {
          setArmed(true);
          setTimeout(() => setArmed(false), 3000);
        }
      }}
    >
      {armed ? 'Bấm lần nữa' : children}
    </button>
  );
}

export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={onClose} onKeyDown={(e) => e.key === 'Escape' && onClose()}>
      <div role="dialog" aria-modal="true" aria-label={title} className="card flex max-h-[85vh] w-full max-w-2xl flex-col" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between border-b border-slate-200 p-3 dark:border-slate-800">
          <h2 className="font-semibold">{title}</h2>
          <button autoFocus className="btn btn-icon" onClick={onClose} aria-label="Đóng">
            <X size={16} />
          </button>
        </div>
        <div className="overflow-auto p-4">{children}</div>
      </div>
    </div>
  );
}

export const Empty = ({ icon, title, hint, action }: { icon: ReactNode; title: string; hint: string; action?: ReactNode }) => (
  <div className="card flex flex-col items-center gap-2 px-6 py-12 text-center">
    <div className="text-slate-400">{icon}</div>
    <p className="font-semibold">{title}</p>
    <p className="muted max-w-md">{hint}</p>
    {action}
  </div>
);
