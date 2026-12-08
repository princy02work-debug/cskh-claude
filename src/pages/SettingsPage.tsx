import { useState } from 'react';
import { CheckCircle2, CircleAlert, Database } from 'lucide-react';
import type { SettingsTab } from '../types';
import { useApp } from '../store';
import { supabase, supabaseHost } from '../lib/supabase';
import { cx } from '../lib/utils';
import ApiSettings from '../components/ApiSettings';
import AccountSettings from '../components/AccountSettings';
import { LanguageSettings, RuleSettings, ToneSettings } from '../components/ContentSettings';
import { CopyButton, Modal, Switch } from '../components/ui';
import schema from '../../supabase/schema.sql?raw';

const TABS: { key: SettingsTab; label: string }[] = [
  { key: 'api', label: 'API AI' },
  { key: 'languages', label: 'Ngôn ngữ' },
  { key: 'tones', label: 'Giọng điệu' },
  { key: 'rules', label: 'Quy tắc Chat Valid' },
  { key: 'data', label: 'Dữ liệu & Supabase' },
  { key: 'account', label: 'Tài khoản' },
];

function DataSettings() {
  const { ws, update, account, syncState, syncError } = useApp();
  const [showSql, setShowSql] = useState(false);
  return (
    <div className="space-y-3">
      <section className="card space-y-2 p-4">
        <h2 className="flex items-center gap-2 font-semibold"><Database size={17} /> Kết nối Supabase (.env)</h2>
        {supabase ? (
          <p className="flex items-center gap-1.5 text-sm font-medium text-emerald-600"><CheckCircle2 size={16} /> Đã nạp cấu hình .env · {supabaseHost}</p>
        ) : (
          <p className="flex items-start gap-1.5 text-sm font-medium text-amber-600">
            <CircleAlert size={16} className="mt-0.5 shrink-0" /> Chưa có cấu hình. Điền VITE_SUPABASE_URL và VITE_SUPABASE_ANON_KEY trong file .env rồi build lại. Dữ liệu đang lưu trên trình duyệt.
          </p>
        )}
        {supabase && account && (
          <p className={cx('text-sm', syncState === 'error' ? 'text-rose-600' : 'text-slate-500')}>
            {syncState === 'error' ? `Lỗi đồng bộ: ${syncError}` : syncState === 'loading' ? 'Đang đồng bộ…' : 'Dữ liệu được đồng bộ theo tài khoản.'}
          </p>
        )}
        <button className="btn" onClick={() => setShowSql(true)}>Xem SQL Schema (RLS)</button>
      </section>

      <section className="card flex items-start gap-3 p-4">
        <Switch label="Ưu tiên lưu API Key cục bộ" checked={ws.prefs.keysLocalOnly} onChange={(keysLocalOnly) => update((w) => ({ ...w, prefs: { ...w.prefs, keysLocalOnly } }))} />
        <div>
          <p className="font-semibold">Ưu tiên lưu API Key cục bộ (LocalStorage)</p>
          <p className="muted">
            {ws.prefs.keysLocalOnly
              ? 'API Key lưu theo tài khoản nhưng chỉ trên trình duyệt này, không gửi lên Supabase.'
              : 'API Key lưu theo tài khoản. Khi có Supabase, khóa được đồng bộ sang máy khác (RLS bảo vệ, nhưng quản trị dự án vẫn đọc được).'}
          </p>
        </div>
      </section>

      {showSql && (
        <Modal title="SQL Schema (RLS)" onClose={() => setShowSql(false)}>
          <p className="muted mb-2">Dán vào Supabase → SQL Editor rồi bấm Run.</p>
          <CopyButton text={schema} />
          <pre className="mt-2 overflow-auto rounded-lg bg-slate-50 p-3 text-xs dark:bg-slate-950">{schema}</pre>
        </Modal>
      )}
    </div>
  );
}

const VIEWS = { api: ApiSettings, languages: LanguageSettings, tones: ToneSettings, rules: RuleSettings, data: DataSettings, account: AccountSettings };

export default function SettingsPage() {
  const { settingsTab, setSettingsTab } = useApp();
  const View = VIEWS[settingsTab];
  return (
    <div className="mx-auto max-w-4xl space-y-3">
      <div role="tablist" className="flex flex-wrap gap-2">
        {TABS.map((t) => (
          <button key={t.key} role="tab" aria-selected={settingsTab === t.key} className={cx('btn', settingsTab === t.key && 'btn-primary')} onClick={() => setSettingsTab(t.key)}>
            {t.label}
          </button>
        ))}
      </div>
      <View />
    </div>
  );
}
