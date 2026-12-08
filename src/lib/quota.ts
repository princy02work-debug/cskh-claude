import type { ApiProvider } from '../types';

const windowId = (ts: number, w: ApiProvider['window']) =>
  w === 'minute' ? Math.floor(ts / 60000) : new Date(ts).toDateString();

export const usedNow = (p: ApiProvider, now = Date.now()) => (windowId(p.windowStart, p.window) === windowId(now, p.window) ? p.used : 0);
export const remaining = (p: ApiProvider, now = Date.now()) => Math.max(0, p.limit - usedNow(p, now));
export const isCooling = (p: ApiProvider, now = Date.now()) => p.cooldownUntil > now;
export const isReady = (p: ApiProvider, now = Date.now()) => !!p.apiKey.trim() && !!p.model && !isCooling(p, now) && remaining(p, now) > 0;

/** API đang chạy = API sẵn sàng đầu tiên theo thứ tự ưu tiên. */
export const activeProvider = (list: ApiProvider[], now = Date.now()) =>
  list.find((p) => isReady(p, now)) ?? list.find((p) => p.apiKey.trim()) ?? list[0];

export const consume = (p: ApiProvider, now = Date.now()): ApiProvider => ({ ...p, used: usedNow(p, now) + 1, windowStart: now });

export const quotaColor = (ratio: number) => (ratio > 0.5 ? 'bg-emerald-500' : ratio > 0.2 ? 'bg-amber-500' : 'bg-rose-500');
