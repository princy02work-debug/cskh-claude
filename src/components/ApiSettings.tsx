import { useState } from 'react';
import { ArrowDown, ArrowUp, CheckCircle2, Loader2, Plus, RefreshCw, RotateCcw, ShieldCheck, Trash2, XCircle } from 'lucide-react';
import type { ApiProvider, ProviderKind } from '../types';
import { useApp } from '../store';
import { BASE_URLS, KIND_LABELS, makeProvider } from '../data/defaults';
import { fetchModels, verifyProvider } from '../lib/ai';
import { isCooling, quotaColor, remaining } from '../lib/quota';
import { cx, formatTime, uid } from '../lib/utils';
import { ConfirmButton, SecretInput } from './ui';

function ProviderCard({ p, index, total }: { p: ApiProvider; index: number; total: number }) {
  const { update, patchProvider, wsRef, toast, now } = useApp();
  const [working, setWorking] = useState<'' | 'verify' | 'models'>('');
  const left = remaining(p, now);
  const patch = (x: Partial<ApiProvider>) => patchProvider(p.id, x, true);

  const move = (delta: number) =>
    update((w) => {
      const list = [...w.providers];
      [list[index], list[index + delta]] = [list[index + delta], list[index]];
      return { ...w, providers: list };
    });

  const run = async (kind: 'verify' | 'models') => {
    setWorking(kind);
    const snapshot = wsRef.current.providers.find((x) => x.id === p.id)!;
    try {
      const models = kind === 'verify' ? await verifyProvider(snapshot) : await fetchModels(snapshot);
      patchProvider(
        p.id,
        (x) => ({
          ...x,
          models,
          syncedAt: Date.now(),
          model: models.includes(x.model) ? x.model : models[0],
          ...(kind === 'verify' ? { status: 'ok' as const, statusMessage: '', cooldownUntil: 0 } : {}),
        }),
        true,
      );
      toast(`${p.name}: đã đồng bộ ${models.length} model`, 'success');
    } catch (e) {
      if (kind === 'verify') patch({ status: 'error', statusMessage: (e as Error).message });
      else toast(`${p.name}: ${(e as Error).message}`, 'error');
    } finally {
      setWorking('');
    }
  };

  return (
    <article className="card space-y-3 p-3 sm:p-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className="rounded-md bg-slate-100 px-2 py-1 text-xs font-bold dark:bg-slate-800">Ưu tiên {index + 1}</span>
        <input className="input min-w-[160px] flex-1 font-semibold" aria-label="Tên API" value={p.name} onChange={(e) => patch({ name: e.target.value })} />
        {p.status === 'ok' && <span className="flex items-center gap-1 text-sm font-semibold text-emerald-600"><CheckCircle2 size={15} /> Đã xác nhận</span>}
        {p.status === 'error' && <span className="flex items-center gap-1 text-sm font-semibold text-rose-600"><XCircle size={15} /> Lỗi kết nối</span>}
        <button className="btn btn-icon" aria-label="Tăng ưu tiên" title="Tăng ưu tiên" disabled={index === 0} onClick={() => move(-1)}><ArrowUp size={15} /></button>
        <button className="btn btn-icon" aria-label="Giảm ưu tiên" title="Giảm ưu tiên" disabled={index === total - 1} onClick={() => move(1)}><ArrowDown size={15} /></button>
        <ConfirmButton className="btn-icon" title="Xóa API" onConfirm={() => update((w) => ({ ...w, providers: w.providers.filter((x) => x.id !== p.id) }))}><Trash2 size={15} /></ConfirmButton>
      </div>
      {p.status === 'error' && <p role="alert" className="text-sm text-rose-600 dark:text-rose-400">{p.statusMessage}</p>}

      <div className="grid gap-3 md:grid-cols-2">
        <div>
          <label className="label" htmlFor={`kind-${p.id}`}>Nhà cung cấp</label>
          <select
            id={`kind-${p.id}`}
            className="input"
            value={p.kind}
            onChange={(e) => {
              const kind = e.target.value as ProviderKind;
              // Đổi nhà cung cấp thì xóa khóa cũ để không gửi nhầm sang máy chủ khác.
              patch({ kind, baseUrl: BASE_URLS[kind], apiKey: '', model: '', models: [], status: 'unverified', statusMessage: '', syncedAt: 0 });
            }}
          >
            {(Object.keys(KIND_LABELS) as ProviderKind[]).map((k) => <option key={k} value={k}>{KIND_LABELS[k]}</option>)}
          </select>
        </div>
        <div>
          <label className="label" htmlFor={`url-${p.id}`}>Base URL</label>
          <input id={`url-${p.id}`} className="input" value={p.baseUrl} readOnly={p.kind !== 'custom'} onChange={(e) => patch({ baseUrl: e.target.value, apiKey: '', status: 'unverified' })} placeholder="https://…/v1" />
        </div>
        <div className="md:col-span-2">
          <span className="label">API Key</span>
          <div className="flex gap-2">
            <div className="flex-1"><SecretInput placeholder="Dán API Key" value={p.apiKey} onChange={(apiKey) => patch({ apiKey: apiKey.trim(), status: 'unverified', statusMessage: '', cooldownUntil: 0 })} /></div>
            <button className="btn btn-primary shrink-0" disabled={!!working} onClick={() => void run('verify')}>
              {working === 'verify' ? <Loader2 size={15} className="animate-spin" /> : <ShieldCheck size={15} />} Xác nhận
            </button>
          </div>
        </div>
        <div className="md:col-span-2">
          <span className="label">Model {p.syncedAt > 0 && <span className="font-normal">· {p.models.length} model, cập nhật {formatTime(p.syncedAt)}</span>}</span>
          <div className="flex gap-2">
            <select className="input" aria-label="Model" value={p.model} onChange={(e) => patch({ model: e.target.value })}>
              {!p.models.includes(p.model) && <option value={p.model}>{p.model || 'Chưa có model'}</option>}
              {p.models.map((m) => <option key={m} value={m}>{m}</option>)}
            </select>
            <button className="btn shrink-0" disabled={!!working} onClick={() => void run('models')}>
              <RefreshCw size={15} className={cx(working === 'models' && 'animate-spin')} /> Cập nhật mới
            </button>
          </div>
        </div>
        <div>
          <span className="label">Hạn mức</span>
          <div className="flex gap-2">
            <input className="input" type="number" min={1} aria-label="Số lượt" value={p.limit || ''} onChange={(e) => patch({ limit: Math.max(0, Math.floor(Number(e.target.value))) })} />
            <select className="input w-auto" aria-label="Chu kỳ" value={p.window} onChange={(e) => patch({ window: e.target.value as 'day' | 'minute', used: 0 })}>
              <option value="day">/ngày</option>
              <option value="minute">/phút</option>
            </select>
          </div>
        </div>
        <div>
          <span className="label">Còn lại {left}/{p.limit}{isCooling(p, now) && ` · Tạm nghỉ ${Math.ceil((p.cooldownUntil - now) / 1000)} giây`}</span>
          <div className="flex items-center gap-2">
            <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
              <div className={cx('h-full', quotaColor(p.limit ? left / p.limit : 0))} style={{ width: `${p.limit ? (left / p.limit) * 100 : 0}%` }} />
            </div>
            <button className="btn shrink-0" onClick={() => patch({ used: 0, cooldownUntil: 0, windowStart: Date.now() })}><RotateCcw size={14} /> Đặt lại</button>
          </div>
        </div>
      </div>
    </article>
  );
}

export default function ApiSettings() {
  const { ws, update } = useApp();
  return (
    <div className="space-y-3">
      <p className="muted">
        API được gọi theo thứ tự ưu tiên; hết hạn mức hoặc lỗi 429 sẽ tự chuyển sang API kế tiếp. Số lượt còn lại là bộ đếm trên máy này, không phải số liệu từ nhà cung cấp.
        Gói miễn phí thay đổi theo thời gian và một số nhà cung cấp (như OpenAI) có thể tính phí.
      </p>
      {ws.providers.map((p, i) => <ProviderCard key={p.id} p={p} index={i} total={ws.providers.length} />)}
      <button className="btn" onClick={() => update((w) => ({ ...w, providers: [...w.providers, makeProvider(uid(), 'API mới', 'custom', '', 100, 'day')] }))}>
        <Plus size={15} /> Thêm API mới
      </button>
    </div>
  );
}
