import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ImageUp, Loader2, LogOut, Trash2, UserRound } from 'lucide-react';
import { useApp } from '../store';
import { supabase } from '../lib/supabase';
import { resizeImage } from '../lib/utils';
import { CopyButton, SecretInput } from './ui';

function LoginForm() {
  const { signIn, signUp, toast } = useApp();
  const [register, setRegister] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null);
  const [loading, setLoading] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setMessage({ text: 'Email không hợp lệ.', error: true });
    if (password.length < 6) return setMessage({ text: 'Mật khẩu cần ít nhất 6 ký tự.', error: true });
    setLoading(true);
    setMessage(null);
    try {
      const note = await (register ? signUp : signIn)(email.trim(), password);
      if (note) setMessage({ text: note, error: false });
      else toast('Đăng nhập thành công', 'success');
    } catch (err) {
      setMessage({ text: (err as Error).message, error: true });
    } finally {
      setLoading(false);
    }
  };

  return (
    <form className="card mx-auto w-full max-w-sm space-y-3 p-5" onSubmit={submit} noValidate>
      <h2 className="text-lg font-bold">{register ? 'Tạo tài khoản' : 'Đăng nhập'}</h2>
      <div>
        <label className="label" htmlFor="email">Email</label>
        <input id="email" className="input" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
      </div>
      <div>
        <label className="label" htmlFor="password">Mật khẩu</label>
        <SecretInput id="password" autoComplete={register ? 'new-password' : 'current-password'} value={password} onChange={setPassword} />
      </div>
      {message && <p role="alert" className={`text-sm ${message.error ? 'text-rose-600' : 'text-emerald-600'}`}>{message.text}</p>}
      <button className="btn btn-primary w-full py-2" disabled={loading}>
        {loading && <Loader2 size={15} className="animate-spin" />}
        {register ? 'Tạo tài khoản' : 'Đăng nhập'}
      </button>
      <button type="button" className="w-full text-sm text-indigo-600 hover:underline dark:text-indigo-400" onClick={() => { setRegister(!register); setMessage(null); }}>
        {register ? 'Đã có tài khoản? Đăng nhập' : 'Chưa có tài khoản? Tạo mới'}
      </button>
      {!supabase && <p className="text-xs text-slate-500">Chưa cấu hình Supabase: tài khoản chỉ lưu trên trình duyệt này, không đồng bộ và không thay cho bảo mật máy tính.</p>}
    </form>
  );
}

export default function AccountSettings() {
  const { account, saveProfile, changePassword, signOut, toast, syncState, syncError } = useApp();
  const fileRef = useRef<HTMLInputElement>(null);
  const [name, setName] = useState('');
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setName(account?.name ?? '');
  }, [account?.id, account?.name]);

  if (!account) return <LoginForm />;

  const guard = async (fn: () => Promise<void>, ok: string) => {
    setSaving(true);
    try {
      await fn();
      toast(ok, 'success');
    } catch (e) {
      toast((e as Error).message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const submitPassword = (e: FormEvent) => {
    e.preventDefault();
    if (next.length < 6) return toast('Mật khẩu mới cần ít nhất 6 ký tự.', 'error');
    if (next !== confirm) return toast('Mật khẩu nhập lại không khớp.', 'error');
    void guard(async () => {
      await changePassword(current, next);
      setCurrent('');
      setNext('');
      setConfirm('');
    }, 'Đã đổi mật khẩu');
  };

  return (
    <div className="mx-auto max-w-xl space-y-3">
      <section className="card space-y-4 p-4">
        <h2 className="text-lg font-bold">Hồ sơ nhân viên</h2>
        <div className="flex items-center gap-4">
          {account.avatar ? (
            <img src={account.avatar} alt="Ảnh đại diện" className="h-20 w-20 rounded-full object-cover" />
          ) : (
            <span className="flex h-20 w-20 items-center justify-center rounded-full bg-slate-200 dark:bg-slate-800"><UserRound size={32} /></span>
          )}
          <div className="space-y-2">
            <p className="muted">{account.email}</p>
            <div className="flex flex-wrap gap-2">
              <button className="btn" onClick={() => fileRef.current?.click()}><ImageUp size={15} /> Tải ảnh lên</button>
              {account.avatar && <button className="btn btn-danger" onClick={() => void guard(() => saveProfile({ avatar: '' }), 'Đã xóa ảnh')}><Trash2 size={15} /> Xóa ảnh</button>}
            </div>
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = '';
                if (file) void guard(async () => saveProfile({ avatar: await resizeImage(file) }), 'Đã cập nhật ảnh đại diện');
              }}
            />
          </div>
        </div>

        <div>
          <span className="label">Mã ID tài khoản</span>
          <div className="flex gap-2">
            <input className="input font-mono text-xs" readOnly aria-label="Mã ID tài khoản" value={account.id} />
            <CopyButton text={account.id} />
          </div>
        </div>

        <div>
          <label className="label" htmlFor="display-name">Tên hiển thị</label>
          <div className="flex gap-2">
            <input id="display-name" className="input" maxLength={40} value={name} onChange={(e) => setName(e.target.value)} />
            <button className="btn btn-primary shrink-0" disabled={saving || !name.trim() || name.trim() === account.name} onClick={() => void guard(() => saveProfile({ name: name.trim() }), 'Đã đổi tên hiển thị')}>Lưu tên</button>
          </div>
        </div>
      </section>

      <form className="card space-y-2 p-4" onSubmit={submitPassword}>
        <h3 className="font-semibold">Đổi mật khẩu</h3>
        <SecretInput placeholder="Mật khẩu hiện tại" autoComplete="current-password" value={current} onChange={setCurrent} />
        <SecretInput placeholder="Mật khẩu mới" autoComplete="new-password" value={next} onChange={setNext} />
        <SecretInput placeholder="Nhập lại mật khẩu mới" autoComplete="new-password" value={confirm} onChange={setConfirm} />
        <button className="btn btn-primary" disabled={saving || !current || !next}>Đổi mật khẩu</button>
      </form>

      <div className="card flex flex-wrap items-center justify-between gap-2 p-4">
        <span className="muted">
          {account.source === 'local' ? 'Phiên cục bộ trên trình duyệt này' : syncState === 'error' ? `Lỗi đồng bộ: ${syncError}` : syncState === 'loading' ? 'Đang đồng bộ…' : 'Đã đồng bộ với Supabase'}
        </span>
        <button className="btn btn-danger" onClick={() => void signOut()}><LogOut size={15} /> Đăng xuất</button>
      </div>
    </div>
  );
}
