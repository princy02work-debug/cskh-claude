import { useState, type KeyboardEvent } from 'react';
import { BookmarkPlus, Check, CheckCheck, Loader2, RefreshCw, Sparkles, Trash2, MessagesSquare, Languages as LanguagesIcon, SlidersHorizontal } from 'lucide-react';
import type { Mode, Option, Extras, HistoryEntry } from '../types';
import { useApp, type ChatSession } from '../store';
import { LENGTHS } from '../data/defaults';
import { buildPrompt, parseGeneration } from '../lib/prompt';
import { complete, runWithFailover } from '../lib/ai';
import { consume } from '../lib/quota';
import { checkLanguage } from '../lib/langCheck';
import { cx, uid } from '../lib/utils';
import { CopyButton, Empty, LangBadge, LangWarning, MODE, ModeBadge } from '../components/ui';

const EXTRA_GROUPS: { key: keyof Extras; label: string }[] = [
  { key: 'clarify', label: 'Hỏi làm rõ cụ thể' },
  { key: 'reassure', label: 'Trấn an / Ghi nhận' },
  { key: 'nextStep', label: 'Bước tiếp theo / Chốt rõ ràng' },
];

export default function ChatPage() {
  const app = useApp();
  const { ws, wsRef, update, sessions, setSessions, busy, setBusy, draft, setDraft, customerMessage, setCustomerMessage, intent, setIntent, go, toast } = app;
  const mode = ws.prefs.mode;
  const language = ws.languages.find((l) => l.id === ws.prefs.langId) ?? ws.languages[0];
  const tone = ws.tones.find((t) => t.id === ws.prefs.toneId) ?? ws.tones[0];
  const length = ws.prefs.length;
  const session = sessions[mode];
  const loading = busy[mode];
  const [errors, setErrors] = useState<Record<Mode, string>>({ rewrite: '', reply: '' });
  const input = mode === 'rewrite' ? draft : customerMessage;

  const setPref = (patch: Partial<typeof ws.prefs>) => update((w) => ({ ...w, prefs: { ...w.prefs, ...patch } }));

  const generate = async (regenerate = false) => {
    const m = mode;
    if (busy[m]) return;
    if (!input.trim()) {
      toast(m === 'rewrite' ? 'Hãy nhập câu nháp trước.' : 'Hãy dán tin nhắn của khách trước.', 'error');
      return;
    }
    // Lệnh tắt "tbn" chỉ đọc từ phần nhân viên gõ, không đọc từ tin nhắn khách.
    let target = language;
    if (/(^|\s)tbn($|[\s.,:;!])/i.test(m === 'rewrite' ? draft : intent)) {
      const spanish = ws.languages.find((l) => l.code === 'es');
      if (spanish) {
        target = spanish;
        if (spanish.id !== language.id) {
          setPref({ langId: spanish.id });
          toast('Lệnh tắt “tbn”: chuyển sang Tiếng Tây Ban Nha.');
        }
      } else toast('Chưa có Tiếng Tây Ban Nha trong danh sách ngôn ngữ.', 'error');
    }

    const old = sessions[m];
    const previous = regenerate && old ? old.result.options.map((o) => o.text) : [];
    setErrors((e) => ({ ...e, [m]: '' }));
    setSessions((s) => ({ ...s, [m]: null }));
    setBusy((b) => ({ ...b, [m]: true }));

    const { system, user } = buildPrompt({
      mode: m,
      input: input.trim(),
      intent: m === 'reply' ? intent : '',
      language: target,
      tone,
      length,
      rules: ws.rules,
      knowledge: ws.knowledge,
      used: ws.used,
      previous,
    });

    try {
      const { value, provider } = await runWithFailover(
        {
          getProviders: () => wsRef.current.providers,
          onAttempt: (id) => app.patchProvider(id, (p) => consume(p)),
          onFail: (id, patch) => app.patchProvider(id, patch),
          notify: (msg) => toast(msg),
        },
        async (p) => parseGeneration(await complete(p, system, user), m),
      );
      const lang = { code: target.code, name: target.name, color: target.color };
      const entry: HistoryEntry = {
        id: uid(),
        at: Date.now(),
        mode: m,
        lang,
        length,
        toneLabel: tone.label,
        input: input.trim(),
        intent: m === 'reply' ? intent.trim() : '',
        providerName: provider.name,
        model: provider.model,
        result: value,
        used: [],
      };
      update((w) => ({ ...w, history: [entry, ...w.history].slice(0, 200) }));
      setSessions((s) => ({ ...s, [m]: { mode: m, lang, length, toneLabel: tone.label, historyId: entry.id, result: value, providerName: provider.name, model: provider.model } }));
    } catch (e) {
      setErrors((x) => ({ ...x, [m]: (e as Error).message }));
      if (old) setSessions((s) => ({ ...s, [m]: old }));
    } finally {
      setBusy((b) => ({ ...b, [m]: false }));
    }
  };

  /** Tự học: câu được Copy / Đã dùng / Lưu mẫu đi vào danh sách 15 câu gần nhất. */
  const learn = (text: string, s: ChatSession) =>
    update((w) => ({
      ...w,
      used: [{ text, at: Date.now(), mode: s.mode, lang: s.lang.code, tone: s.toneLabel, length: s.length }, ...w.used.filter((u) => u.text !== text)].slice(0, 15),
      history: w.history.map((h) => (h.id === s.historyId && !h.used.includes(text) ? { ...h, used: [...h.used, text] } : h)),
    }));

  const saveTemplate = (option: Option, s: ChatSession) => {
    learn(option.text, s);
    if (ws.templates.some((t) => t.text === option.text)) return toast('Câu này đã có trong Kho mẫu.');
    update((w) => ({
      ...w,
      templates: [
        { id: uid(), at: Date.now(), mode: s.mode, lang: s.lang, title: (option.backVi || option.text).slice(0, 70), text: option.text, backVi: option.backVi },
        ...w.templates,
      ],
    }));
    toast('Đã lưu vào Kho mẫu', 'success');
  };

  const onKey = (e: KeyboardEvent) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      void generate();
    }
  };

  const clear = () => {
    if (mode === 'rewrite') setDraft('');
    else {
      setCustomerMessage('');
      setIntent('');
    }
    setSessions((s) => ({ ...s, [mode]: null }));
    setErrors((e) => ({ ...e, [mode]: '' }));
  };

  const activeRules = ws.rules.filter((r) => r.enabled).length;
  const activeKnowledge = ws.knowledge.filter((k) => k.enabled).length;
  const chip = (on: boolean) =>
    cx('btn', on && 'border-slate-900 bg-slate-900 text-white hover:bg-slate-800 dark:border-slate-100 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white');
  const link = 'flex items-center gap-1 text-xs font-medium text-indigo-600 hover:underline dark:text-indigo-400';

  return (
    <div className="grid items-start gap-3 lg:grid-cols-[minmax(0,9fr)_minmax(0,11fr)] lg:gap-4">
      {/* Cột trái 45% */}
      <section className="card space-y-4 p-3 sm:p-4">
        <div role="tablist" className="grid grid-cols-2 gap-2">
          {(['rewrite', 'reply'] as Mode[]).map((m) => (
            <button
              key={m}
              role="tab"
              aria-selected={mode === m}
              onClick={() => setPref({ mode: m })}
              className={cx('rounded-lg border-2 px-2 py-2 text-left', mode === m ? MODE[m].solid : cx('border-transparent', MODE[m].badge))}
            >
              <span className="block text-sm font-bold">{MODE[m].tab}</span>
              <span className="block text-xs opacity-80">{MODE[m].label}</span>
            </button>
          ))}
        </div>

        {mode === 'rewrite' ? (
          <div>
            <label className="label" htmlFor="draft">Câu nháp tiếng Việt</label>
            <textarea id="draft" className="input min-h-[140px]" value={draft} onChange={(e) => setDraft(e.target.value)} onKeyDown={onKey} placeholder="Ví dụ: Em đã nhận được biên lai, đã chuyển bộ phận tài chính kiểm tra, anh theo dõi giúp em…" />
            <p className="mt-1 text-xs text-slate-400">Ctrl + Enter để tạo nhanh</p>
          </div>
        ) : (
          <div className="space-y-3">
            <div>
              <label className="label" htmlFor="customer">Tin nhắn của khách</label>
              <textarea id="customer" className="input min-h-[120px]" value={customerMessage} onChange={(e) => setCustomerMessage(e.target.value)} onKeyDown={onKey} placeholder="Dán nguyên văn tin nhắn khách gửi" />
            </div>
            <div>
              <label className="label" htmlFor="intent">Ý định xử lý (tùy chọn, tiếng Việt)</label>
              <textarea id="intent" className="input min-h-[64px]" value={intent} onChange={(e) => setIntent(e.target.value)} onKeyDown={onKey} placeholder="Bỏ trống để AI tự đề xuất theo chuẩn Chat Valid" />
            </div>
          </div>
        )}

        <div>
          <div className="mb-1 flex items-center justify-between">
            <span className="label mb-0">Ngôn ngữ phản hồi</span>
            <button className={link} onClick={() => go('settings', 'languages')}>
              <LanguagesIcon size={13} /> Quản lý ngôn ngữ
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            {ws.languages.map((l) => (
              <button key={l.id} className={chip(l.id === language.id)} aria-pressed={l.id === language.id} onClick={() => setPref({ langId: l.id })}>
                <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: l.color }} />
                <span className="text-left">{l.name} <span className="font-normal opacity-70">({l.native})</span></span>
              </button>
            ))}
          </div>
        </div>

        <div>
          <span className="label">Độ dài tin nhắn</span>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {LENGTHS.map((l) => (
              <button key={l.key} className={cx(chip(l.key === length), 'flex-col gap-0 px-1')} aria-pressed={l.key === length} onClick={() => setPref({ length: l.key })}>
                <span className="whitespace-nowrap">{l.label}</span>
                <span className="text-[11px] font-normal opacity-70">{l.range}</span>
              </button>
            ))}
          </div>
        </div>

        <div>
          <div className="mb-1 flex items-center justify-between">
            <span className="label mb-0">Giọng điệu phản hồi</span>
            <button className={link} onClick={() => go('settings', 'tones')}>
              <SlidersHorizontal size={13} /> Sửa giọng điệu
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            {ws.tones.map((t) => (
              <button key={t.id} className={chip(t.id === tone.id)} aria-pressed={t.id === tone.id} title={t.description} onClick={() => setPref({ toneId: t.id })}>
                {t.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex gap-2">
          <button className={cx('btn flex-1 py-2.5 text-base font-semibold', MODE[mode].solid)} disabled={loading} onClick={() => void generate()}>
            {loading ? <Loader2 size={18} className="animate-spin" /> : <Sparkles size={18} />}
            {loading ? 'Đang tạo…' : 'Tạo câu chat'}
          </button>
          <button className="btn px-4" onClick={clear} disabled={loading}>
            <Trash2 size={16} /> Xóa
          </button>
        </div>

        <div className="flex flex-wrap gap-x-4 gap-y-1 border-t border-slate-200 pt-2 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
          <button className="hover:underline" onClick={() => go('brain')}>Trí tuệ: <b>{activeKnowledge}</b> khối</button>
          <button className="hover:underline" onClick={() => go('settings', 'rules')}>Quy tắc QA: <b>{activeRules}</b> đang bật</button>
          <span>Chống lặp: <b>{ws.used.length}/15</b> câu</span>
        </div>
      </section>

      {/* Cột phải 55% */}
      <section className="space-y-3" aria-live="polite" aria-busy={loading}>
        {errors[mode] && (
          <div role="alert" className="whitespace-pre-line rounded-xl border border-rose-300 bg-rose-50 p-3 text-sm text-rose-800 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200">
            {errors[mode]}
            <button className="btn mt-2 flex" onClick={() => go('settings', 'api')}>Mở cài đặt API</button>
          </div>
        )}

        {loading && (
          <div className="card flex items-center justify-center gap-2 p-10 text-sm text-slate-500">
            <Loader2 size={18} className="animate-spin" /> Đang tạo 3 phương án…
          </div>
        )}

        {!loading && !session && !errors[mode] && (
          <Empty
            icon={<MessagesSquare size={32} />}
            title="Chưa có phương án"
            hint={mode === 'rewrite' ? 'Nhập câu nháp rồi bấm Tạo câu chat để nhận 3 cách viết khác nhau.' : 'Dán tin nhắn khách rồi bấm Tạo câu chat để xem nghĩa tiếng Việt và 3 phương án trả lời.'}
          />
        )}

        {session && (
          <>
            {session.result.understanding && (
              <div className="card border-l-4 border-l-teal-500 p-3 dark:border-l-teal-500">
                <p className="label text-teal-700 dark:text-teal-400">Hiểu tin nhắn khách hàng</p>
                <p className="whitespace-pre-line text-sm">{session.result.understanding.translation}</p>
                <p className="mt-2 rounded-lg bg-teal-50 px-2.5 py-1.5 text-sm font-medium text-teal-900 dark:bg-teal-950/60 dark:text-teal-200">{session.result.understanding.summary}</p>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs text-slate-500">
                {session.providerName} · {session.model}
              </span>
              <button className="btn" onClick={() => void generate(true)}>
                <RefreshCw size={15} /> Tạo phương án khác
              </button>
            </div>

            {session.result.options.map((o, i) => {
              const used = ws.history.find((h) => h.id === session.historyId)?.used.includes(o.text);
              return (
                <article key={`${session.historyId}-${i}`} className={cx('card border-l-4 p-3 sm:p-4', MODE[session.mode].border)}>
                  <div className="mb-2 flex flex-wrap items-center gap-2">
                    <span className="text-sm font-bold">Phương án {i + 1}</span>
                    <ModeBadge mode={session.mode} />
                    <LangBadge lang={session.lang} />
                  </div>
                  <p className="whitespace-pre-line leading-relaxed" lang={session.lang.code}>{o.text}</p>
                  <p className="mt-2 border-t border-dashed border-slate-200 pt-2 text-sm text-slate-500 dark:border-slate-700 dark:text-slate-400">{o.backVi}</p>
                  <LangWarning issues={checkLanguage(o.text, session.lang.code)} />
                  <div className="mt-3 flex flex-wrap gap-2">
                    <CopyButton text={o.text} onCopied={() => learn(o.text, session)} />
                    <button className={cx('btn', used && 'border-emerald-500 text-emerald-700 dark:text-emerald-400')} onClick={() => { learn(o.text, session); toast('Đã đánh dấu đã dùng', 'success'); }}>
                      {used ? <CheckCheck size={15} /> : <Check size={15} />} Đã dùng
                    </button>
                    <button className="btn" onClick={() => saveTemplate(o, session)}>
                      <BookmarkPlus size={15} /> Lưu mẫu
                    </button>
                  </div>
                </article>
              );
            })}

            <div className="rounded-xl border-2 border-dashed border-slate-300 p-3 dark:border-slate-700">
              <h2 className="mb-2 font-semibold">Đề xuất đoạn chat bổ sung</h2>
              <div className="space-y-3">
                {EXTRA_GROUPS.map((g) => (
                  <div key={g.key}>
                    <p className="label">{g.label}</p>
                    <ul className="space-y-1.5">
                      {session.result.extras[g.key].map((x, i) => (
                        <li key={i} className="card flex items-start gap-2 p-2.5">
                          <div className="min-w-0 flex-1">
                            <p className="text-sm" lang={session.lang.code}>{x.text}</p>
                            <p className="text-xs text-slate-500 dark:text-slate-400">{x.vi}</p>
                            <LangWarning issues={checkLanguage(x.text, session.lang.code)} />
                          </div>
                          <CopyButton compact text={x.text} onCopied={() => learn(x.text, session)} />
                        </li>
                      ))}
                      {!session.result.extras[g.key].length && <li className="muted">AI không đề xuất mục này.</li>}
                    </ul>
                  </div>
                ))}
              </div>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
