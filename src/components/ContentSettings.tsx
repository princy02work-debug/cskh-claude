import { useState } from 'react';
import { Plus, RotateCcw, Trash2 } from 'lucide-react';
import type { Language, Rule, Tone } from '../types';
import { useApp } from '../store';
import { defaultLanguages, defaultRules, defaultTones } from '../data/defaults';
import { resolveLanguage } from '../lib/language';
import { uid } from '../lib/utils';
import { ConfirmButton, LangBadge, LockedRule, Switch } from './ui';

export function LanguageSettings() {
  const { ws, update, toast } = useApp();
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const add = () => {
    const result = resolveLanguage(name, ws.languages);
    if (!result.ok) return setError(result.error);
    update((w) => ({ ...w, languages: [...w.languages, result.language] }));
    setName('');
    setError('');
    toast(`Đã thêm ${result.language.name} (${result.language.code})`, 'success');
  };
  const patch = (id: string, x: Partial<Language>) => update((w) => ({ ...w, languages: w.languages.map((l) => (l.id === id ? { ...l, ...x } : l)) }));

  return (
    <div className="space-y-3">
      <div className="card p-3">
        <label className="label" htmlFor="new-lang">Thêm ngôn ngữ (chỉ cần gõ tên)</label>
        <div className="flex gap-2">
          <input id="new-lang" className="input" placeholder="Thái Lan, Indonesia, Bồ Đào Nha, Nhật, Hàn, Pháp…" value={name} onChange={(e) => { setName(e.target.value); setError(''); }} onKeyDown={(e) => e.key === 'Enter' && add()} />
          <button className="btn btn-primary shrink-0" onClick={add}><Plus size={15} /> Thêm</button>
        </div>
        {error && <p role="alert" className="mt-1 text-sm text-rose-600">{error}</p>}
      </div>
      {ws.languages.map((l) => (
        <article key={l.id} className="card p-3">
          <div className="flex flex-wrap items-center gap-2">
            <LangBadge lang={l} />
            <span className="muted">{l.native} · mã ISO: {l.code}</span>
            <input type="color" className="ml-auto h-8 w-10 cursor-pointer rounded border-0 bg-transparent" aria-label="Màu nhãn" value={l.color} onChange={(e) => patch(l.id, { color: e.target.value })} />
            <ConfirmButton className="btn-icon" title={ws.languages.length <= 1 ? 'Phải giữ tối thiểu 1 ngôn ngữ' : 'Xóa ngôn ngữ'} disabled={ws.languages.length <= 1} onConfirm={() => update((w) => ({ ...w, languages: w.languages.filter((x) => x.id !== l.id) }))}>
              <Trash2 size={15} />
            </ConfirmButton>
          </div>
          <label className="label mt-2" htmlFor={`ins-${l.id}`}>Chỉ dẫn thuần ngôn ngữ cho AI</label>
          <textarea id={`ins-${l.id}`} className="input" rows={2} value={l.instruction} onChange={(e) => patch(l.id, { instruction: e.target.value })} />
        </article>
      ))}
      <ConfirmButton onConfirm={() => { update((w) => ({ ...w, languages: defaultLanguages(), prefs: { ...w.prefs, langId: 'en' } })); toast('Đã khôi phục ngôn ngữ mặc định', 'success'); }}>
        <RotateCcw size={15} /> Khôi phục mặc định
      </ConfirmButton>
    </div>
  );
}

export function ToneSettings() {
  const { ws, update, toast } = useApp();
  const patch = (id: string, x: Partial<Tone>) => update((w) => ({ ...w, tones: w.tones.map((t) => (t.id === id ? { ...t, ...x } : t)) }));
  return (
    <div className="space-y-3">
      {ws.tones.map((t) => (
        <article key={t.id} className="card space-y-2 p-3">
          <div className="flex gap-2">
            <input className="input font-semibold" aria-label="Tên nút" placeholder="Tên nút" value={t.label} onChange={(e) => patch(t.id, { label: e.target.value })} />
            <ConfirmButton className="btn-icon shrink-0" title="Xóa giọng điệu" disabled={ws.tones.length <= 1} onConfirm={() => update((w) => ({ ...w, tones: w.tones.filter((x) => x.id !== t.id) }))}><Trash2 size={15} /></ConfirmButton>
          </div>
          <input className="input" aria-label="Mô tả" placeholder="Mô tả ngắn" value={t.description} onChange={(e) => patch(t.id, { description: e.target.value })} />
          <textarea className="input" rows={2} aria-label="Chỉ dẫn AI" placeholder="Chỉ dẫn cho AI" value={t.instruction} onChange={(e) => patch(t.id, { instruction: e.target.value })} />
        </article>
      ))}
      <div className="flex flex-wrap gap-2">
        <button className="btn btn-primary" onClick={() => update((w) => ({ ...w, tones: [...w.tones, { id: uid(), label: 'Giọng điệu mới', description: '', instruction: '' }] }))}><Plus size={15} /> Thêm giọng điệu</button>
        <ConfirmButton onConfirm={() => { update((w) => ({ ...w, tones: defaultTones(), prefs: { ...w.prefs, toneId: 'polite' } })); toast('Đã khôi phục giọng điệu mặc định', 'success'); }}>
          <RotateCcw size={15} /> Khôi phục mặc định
        </ConfirmButton>
      </div>
    </div>
  );
}

export function RuleSettings() {
  const { ws, update, toast } = useApp();
  const patch = (id: string, x: Partial<Rule>) => update((w) => ({ ...w, rules: w.rules.map((r) => (r.id === id ? { ...r, ...x } : r)) }));
  return (
    <div className="space-y-3">
      <LockedRule />
      {ws.rules.map((r, i) => (
        <article key={r.id} className="card space-y-2 p-3">
          <div className="flex items-center gap-2">
            <Switch label={`Bật hoặc tắt quy tắc ${i + 1}`} checked={r.enabled} onChange={(enabled) => patch(r.id, { enabled })} />
            <span className="text-sm font-bold">{i + 1}.</span>
            <input className="input font-semibold" aria-label="Tên quy tắc" value={r.title} onChange={(e) => patch(r.id, { title: e.target.value })} />
            <ConfirmButton className="btn-icon shrink-0" title="Xóa quy tắc" onConfirm={() => update((w) => ({ ...w, rules: w.rules.filter((x) => x.id !== r.id) }))}><Trash2 size={15} /></ConfirmButton>
          </div>
          <textarea className="input" rows={3} aria-label="Nội dung quy tắc" value={r.content} onChange={(e) => patch(r.id, { content: e.target.value })} />
        </article>
      ))}
      <div className="flex flex-wrap gap-2">
        <button className="btn btn-primary" onClick={() => update((w) => ({ ...w, rules: [...w.rules, { id: uid(), title: 'Quy tắc mới', content: '', enabled: true }] }))}><Plus size={15} /> Thêm quy tắc</button>
        <ConfirmButton onConfirm={() => { update((w) => ({ ...w, rules: defaultRules() })); toast('Đã khôi phục 7 quy tắc mặc định', 'success'); }}>
          <RotateCcw size={15} /> Khôi phục mặc định
        </ConfirmButton>
      </div>
    </div>
  );
}
