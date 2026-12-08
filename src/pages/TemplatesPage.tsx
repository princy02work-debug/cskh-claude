import { useState } from 'react';
import { Library, Pencil, Trash2 } from 'lucide-react';
import type { Mode, Template } from '../types';
import { useApp } from '../store';
import { checkLanguage } from '../lib/langCheck';
import { cx, formatTime, stripAccents } from '../lib/utils';
import { ConfirmButton, CopyButton, Empty, LangBadge, LangWarning, MODE, ModeBadge } from '../components/ui';

export default function TemplatesPage() {
  const { ws, update, go } = useApp();
  const [query, setQuery] = useState('');
  const [mode, setMode] = useState<'all' | Mode>('all');
  const [lang, setLang] = useState('all');
  const [edit, setEdit] = useState<Template | null>(null);
  const q = stripAccents(query);
  const langs = [...new Map(ws.templates.map((t) => [t.lang.code, t.lang])).values()];
  const list = ws.templates.filter(
    (t) => (mode === 'all' || t.mode === mode) && (lang === 'all' || t.lang.code === lang) && (!q || stripAccents(`${t.title} ${t.text} ${t.backVi}`).includes(q)),
  );

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        <input className="input min-w-[200px] flex-1" placeholder="Tìm câu mẫu" value={query} onChange={(e) => setQuery(e.target.value)} />
        <select className="input w-auto" aria-label="Lọc theo loại" value={mode} onChange={(e) => setMode(e.target.value as 'all' | Mode)}>
          <option value="all">Tất cả loại</option>
          <option value="rewrite">{MODE.rewrite.label}</option>
          <option value="reply">{MODE.reply.label}</option>
        </select>
        <select className="input w-auto" aria-label="Lọc theo ngôn ngữ" value={lang} onChange={(e) => setLang(e.target.value)}>
          <option value="all">Tất cả ngôn ngữ</option>
          {langs.map((l) => <option key={l.code} value={l.code}>{l.name}</option>)}
        </select>
      </div>

      {!list.length && (
        <Empty
          icon={<Library size={32} />}
          title={ws.templates.length ? 'Không có câu mẫu phù hợp' : 'Kho mẫu đang trống'}
          hint={ws.templates.length ? 'Thử từ khóa hoặc bộ lọc khác.' : 'Bấm Lưu mẫu trên một phương án khi trực chat để dùng lại.'}
          action={!ws.templates.length ? <button className="btn btn-primary" onClick={() => go('chat')}>Mở Trực chat</button> : undefined}
        />
      )}

      <div className="grid items-start gap-3 md:grid-cols-2">
        {list.map((t) => (
          <article key={t.id} className={cx('card border-l-4 p-3', MODE[t.mode].border)}>
            <div className="mb-2 flex flex-wrap items-center gap-2">
              <ModeBadge mode={t.mode} />
              <LangBadge lang={t.lang} />
              <span className="text-xs text-slate-500">{formatTime(t.at)}</span>
            </div>
            {edit?.id === t.id ? (
              <div className="space-y-2">
                <input className="input" aria-label="Tiêu đề" value={edit.title} onChange={(e) => setEdit({ ...edit, title: e.target.value })} />
                <textarea className="input min-h-[120px]" aria-label="Nội dung" value={edit.text} onChange={(e) => setEdit({ ...edit, text: e.target.value })} />
                <div className="flex gap-2">
                  <button className="btn btn-primary" disabled={!edit.text.trim()} onClick={() => { update((w) => ({ ...w, templates: w.templates.map((x) => (x.id === t.id ? edit : x)) })); setEdit(null); }}>Lưu</button>
                  <button className="btn" onClick={() => setEdit(null)}>Hủy</button>
                </div>
              </div>
            ) : (
              <>
                <h3 className="text-sm font-semibold">{t.title}</h3>
                <p className="mt-1 whitespace-pre-line text-sm">{t.text}</p>
                <p className="mt-2 text-xs text-slate-500">{t.backVi}</p>
                <LangWarning issues={checkLanguage(t.text, t.lang.code)} />
                <div className="mt-3 flex gap-2">
                  <CopyButton text={t.text} />
                  <button className="btn" onClick={() => setEdit(t)}><Pencil size={14} /> Sửa</button>
                  <ConfirmButton onConfirm={() => update((w) => ({ ...w, templates: w.templates.filter((x) => x.id !== t.id) }))}><Trash2 size={14} /> Xóa</ConfirmButton>
                </div>
              </>
            )}
          </article>
        ))}
      </div>
    </div>
  );
}
