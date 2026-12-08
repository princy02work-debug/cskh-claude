import { useState } from 'react';
import { CheckCheck, History, Trash2 } from 'lucide-react';
import type { Mode } from '../types';
import { useApp } from '../store';
import { LENGTHS } from '../data/defaults';
import { checkLanguage } from '../lib/langCheck';
import { cx, formatTime, stripAccents } from '../lib/utils';
import { ConfirmButton, CopyButton, Empty, LangBadge, LangWarning, MODE, ModeBadge } from '../components/ui';

export default function HistoryPage() {
  const { ws, update, go } = useApp();
  const [query, setQuery] = useState('');
  const [mode, setMode] = useState<'all' | Mode>('all');
  const q = stripAccents(query);
  const list = ws.history.filter(
    (h) => (mode === 'all' || h.mode === mode) && (!q || stripAccents([h.input, h.intent, ...h.result.options.flatMap((o) => [o.text, o.backVi])].join(' ')).includes(q)),
  );

  return (
    <div className="mx-auto max-w-4xl space-y-3">
      <div className="flex flex-wrap gap-2">
        <input className="input min-w-[200px] flex-1" placeholder="Tìm trong lịch sử" value={query} onChange={(e) => setQuery(e.target.value)} />
        <select className="input w-auto" aria-label="Lọc theo loại" value={mode} onChange={(e) => setMode(e.target.value as 'all' | Mode)}>
          <option value="all">Tất cả loại</option>
          <option value="rewrite">{MODE.rewrite.label}</option>
          <option value="reply">{MODE.reply.label}</option>
        </select>
        {ws.history.length > 0 && <ConfirmButton onConfirm={() => update((w) => ({ ...w, history: [] }))}><Trash2 size={15} /> Xóa lịch sử</ConfirmButton>}
      </div>

      {!list.length && (
        <Empty
          icon={<History size={32} />}
          title={ws.history.length ? 'Không có kết quả phù hợp' : 'Chưa có lịch sử'}
          hint={ws.history.length ? 'Thử từ khóa hoặc bộ lọc khác.' : 'Mỗi lần tạo câu chat sẽ được lưu tại đây (tối đa 200 lượt gần nhất).'}
          action={!ws.history.length ? <button className="btn btn-primary" onClick={() => go('chat')}>Mở Trực chat</button> : undefined}
        />
      )}

      {list.map((h) => (
        <details key={h.id} className={cx('card border-l-4 p-3', MODE[h.mode].border)}>
          <summary className="cursor-pointer">
            <span className="inline-flex flex-wrap items-center gap-2 align-middle">
              <ModeBadge mode={h.mode} />
              <LangBadge lang={h.lang} />
              <span className="text-xs text-slate-500">
                {formatTime(h.at)} · {LENGTHS.find((l) => l.key === h.length)?.label} · {h.toneLabel}
              </span>
              {h.used.length > 0 && <span className="flex items-center gap-1 text-xs font-medium text-emerald-600"><CheckCheck size={13} /> Đã dùng</span>}
            </span>
            <span className="mt-1 line-clamp-2 block text-sm">{h.input}</span>
          </summary>
          <div className="mt-3 space-y-2 border-t border-slate-200 pt-3 text-sm dark:border-slate-800">
            {h.intent && <p><b>Ý định xử lý:</b> {h.intent}</p>}
            {h.result.understanding && <p className="rounded-lg bg-teal-50 p-2 dark:bg-teal-950/50">{h.result.understanding.translation}<br /><b>{h.result.understanding.summary}</b></p>}
            {h.result.options.map((o, i) => (
              <div key={i} className="flex items-start gap-2 rounded-lg bg-slate-50 p-2.5 dark:bg-slate-950">
                <div className="min-w-0 flex-1">
                  <p className="whitespace-pre-line">{o.text}</p>
                  <p className="mt-1 text-xs text-slate-500">{o.backVi}</p>
                  {h.used.includes(o.text) && <p className="mt-1 text-xs font-medium text-emerald-600">Đã dùng</p>}
                  <LangWarning issues={checkLanguage(o.text, h.lang.code)} />
                </div>
                <CopyButton compact text={o.text} />
              </div>
            ))}
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs text-slate-500">{h.providerName} · {h.model}</span>
              <ConfirmButton onConfirm={() => update((w) => ({ ...w, history: w.history.filter((x) => x.id !== h.id) }))}><Trash2 size={14} /> Xóa</ConfirmButton>
            </div>
          </div>
        </details>
      ))}
    </div>
  );
}
