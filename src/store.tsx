import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Account, ApiProvider, Generation, Mode, PageKey, SettingsTab, Workspace, LangTag, LengthKey } from './types';
import { defaultProviders, defaultWorkspace } from './data/defaults';
import { fetchModels } from './lib/ai';
import { supabase } from './lib/supabase';
import { copyText, uid } from './lib/utils';

const WS_KEY = 'chatpro.workspace';
const META_KEY = 'chatpro.meta';
const ACCOUNTS_KEY = 'chatpro.accounts';
const SESSION_KEY = 'chatpro.session';
const PROFILE_KEY = 'chatpro.profiles';

const read = <T,>(key: string, fallback: T): T => {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
};
const write = (key: string, value: unknown) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
};

const hydrate = (saved: Partial<Workspace>): Workspace => {
  const d = defaultWorkspace();
  return { ...d, ...saved, prefs: { ...d.prefs, ...saved.prefs } };
};

interface Meta {
  owner: string;
  updatedAt: number;
  /** Tài khoản mà bản trên máy này đã từng đồng bộ thành công. */
  synced?: string;
  /** API Key của chủ sở hữu đang được mở trong app. */
  unlocked?: boolean;
}
type KeyVault = Record<string, Pick<ApiProvider, 'apiKey' | 'status'>>;
const vaultKey = (owner: string) => `chatpro.keys.${owner}`;

export interface ChatSession {
  mode: Mode;
  lang: LangTag;
  length: LengthKey;
  toneLabel: string;
  historyId: string;
  result: Generation;
  providerName: string;
  model: string;
}

interface LocalAccount {
  id: string;
  email: string;
  salt: string;
  hash: string;
}
type Profiles = Record<string, { name: string; avatar: string }>;

export interface Toast {
  id: string;
  message: string;
  type: 'info' | 'success' | 'error';
}

async function hashPassword(password: string, salt: string) {
  if (!crypto.subtle) throw new Error('Trình duyệt chỉ cho phép đăng nhập trên HTTPS hoặc localhost.');
  const material = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: new TextEncoder().encode(salt), iterations: 100000, hash: 'SHA-256' },
    material,
    256,
  );
  return Array.from(new Uint8Array(bits), (b) => b.toString(16).padStart(2, '0')).join('');
}

function useAppState() {
  const [ws, setWs] = useState<Workspace>(() => hydrate(read<Partial<Workspace>>(WS_KEY, {})));
  const wsRef = useRef(ws);
  const metaRef = useRef<Meta>(read<Meta>(META_KEY, { owner: '', updatedAt: 0 }));

  const [page, setPage] = useState<PageKey>('chat');
  const [settingsTab, setSettingsTab] = useState<SettingsTab>('api');
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [dark, setDark] = useState(() => document.documentElement.classList.contains('dark'));
  const [now, setNow] = useState(Date.now());

  // Nội dung đang nhập giữ ở đây để không mất khi chuyển trang hoặc chuyển API.
  const [draft, setDraft] = useState('');
  const [customerMessage, setCustomerMessage] = useState('');
  const [intent, setIntent] = useState('');
  const [sessions, setSessions] = useState<Record<Mode, ChatSession | null>>({ rewrite: null, reply: null });
  const [busy, setBusy] = useState<Record<Mode, boolean>>({ rewrite: false, reply: false });

  const [account, setAccount] = useState<Account | null>(null);
  const [syncState, setSyncState] = useState<'off' | 'loading' | 'ok' | 'error'>('off');
  const [syncError, setSyncError] = useState('');
  const syncReady = useRef(false);

  const toast = useCallback((message: string, type: Toast['type'] = 'info') => {
    const id = uid();
    setToasts((t) => [...t.slice(-3), { id, message, type }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4000);
  }, []);

  /** Cập nhật dữ liệu; wsRef luôn là bản mới nhất cho các tác vụ bất đồng bộ. */
  const update = useCallback(
    (fn: (w: Workspace) => Workspace, touch = true) => {
      const next = fn(wsRef.current);
      wsRef.current = next;
      if (touch) metaRef.current = { ...metaRef.current, updatedAt: Date.now() };
      if (!write(WS_KEY, next)) toast('Bộ nhớ trình duyệt đã đầy, thay đổi chưa được lưu.', 'error');
      write(META_KEY, metaRef.current);
      setWs(next);
    },
    [toast],
  );

  const patchProvider = useCallback(
    (id: string, patch: Partial<ApiProvider> | ((p: ApiProvider) => ApiProvider), touch = false) =>
      update(
        (w) => ({ ...w, providers: w.providers.map((p) => (p.id !== id ? p : typeof patch === 'function' ? patch(p) : { ...p, ...patch })) }),
        touch,
      ),
    [update],
  );

  const copy = useCallback(
    async (text: string) => {
      const ok = await copyText(text);
      toast(ok ? 'Đã sao chép' : 'Không sao chép được', ok ? 'success' : 'error');
      return ok;
    },
    [toast],
  );

  const go = useCallback((p: PageKey, tab?: SettingsTab) => {
    setPage(p);
    if (tab) setSettingsTab(tab);
    window.scrollTo(0, 0);
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
  }, [dark]);
  const toggleDark = () => {
    setDark((d) => {
      try {
        localStorage.setItem('chatpro.theme', d ? 'light' : 'dark');
      } catch {
        /* bỏ qua */
      }
      return !d;
    });
  };

  // Làm mới bộ đếm hạn mức và cooldown.
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 5000);
    return () => clearInterval(t);
  }, []);

  // Dữ liệu thay đổi ở tab trình duyệt khác.
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === WS_KEY && e.newValue) {
        wsRef.current = hydrate(JSON.parse(e.newValue));
        metaRef.current = read<Meta>(META_KEY, metaRef.current);
        setWs(wsRef.current);
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  // Tự tải model OpenRouter Free khi mở web.
  useEffect(() => {
    wsRef.current.providers
      .filter((p) => p.kind === 'openrouter')
      .forEach((p) =>
        fetchModels(p)
          .then((models) => patchProvider(p.id, (x) => ({ ...x, models, syncedAt: Date.now(), model: models.includes(x.model) ? x.model : models[0] })))
          .catch(() => undefined),
      );
  }, [patchProvider]);

  /* ---------- Tài khoản ---------- */

  /** Đăng xuất: cất API Key vào ngăn riêng của tài khoản và gỡ khỏi app. */
  const lockKeys = useCallback(() => {
    const { owner, unlocked } = metaRef.current;
    if (!owner || !unlocked) return;
    const vault: KeyVault = {};
    wsRef.current.providers.forEach((p) => {
      if (p.apiKey) vault[p.id] = { apiKey: p.apiKey, status: p.status };
    });
    // Không cất được thì giữ nguyên, tránh làm mất khóa.
    if (!write(vaultKey(owner), vault)) return;
    metaRef.current = { ...metaRef.current, unlocked: false };
    update((w) => ({ ...w, providers: w.providers.map((p) => ({ ...p, apiKey: '', status: 'unverified' as const, statusMessage: '' })) }), false);
  }, [update]);

  const unlockKeys = useCallback(() => {
    const { owner } = metaRef.current;
    const vault = read<KeyVault>(vaultKey(owner), {});
    metaRef.current = { ...metaRef.current, unlocked: true };
    update((w) => ({ ...w, providers: w.providers.map((p) => (vault[p.id] ? { ...p, ...vault[p.id] } : p)) }), false);
    try {
      localStorage.removeItem(vaultKey(owner));
    } catch {
      /* bỏ qua */
    }
  }, [update]);

  /** Dữ liệu của người khác trên cùng máy không được lẫn sang tài khoản mới. */
  const claimWorkspace = useCallback(
    (ownerId: string) => {
      const { owner } = metaRef.current;
      if (owner && owner !== ownerId) {
        lockKeys();
        const backup = `${WS_KEY}.${owner}`;
        write(backup, { ...wsRef.current, providers: wsRef.current.providers.map((p) => ({ ...p, apiKey: '', status: 'unverified' })) });
        const mine = read<Partial<Workspace> | null>(`${WS_KEY}.${ownerId}`, null);
        metaRef.current = { owner: ownerId, updatedAt: 0 };
        update(() => (mine ? hydrate(mine) : { ...defaultWorkspace(), providers: defaultProviders() }), false);
        setSessions({ rewrite: null, reply: null });
        setDraft('');
        setCustomerMessage('');
        setIntent('');
      } else {
        metaRef.current = { ...metaRef.current, owner: ownerId };
        write(META_KEY, metaRef.current);
      }
      unlockKeys();
    },
    [update, lockKeys, unlockKeys],
  );

  const cloudPayload = useCallback((w: Workspace) => {
    const profile = read<Profiles>(PROFILE_KEY, {})[metaRef.current.owner];
    return {
      ...w,
      providers: w.providers.map((p) => ({ ...p, apiKey: w.prefs.keysLocalOnly ? '' : p.apiKey, used: 0, cooldownUntil: 0 })),
      profile,
    };
  }, []);

  const push = useCallback(async () => {
    if (!supabase || !syncReady.current) return;
    const { error } = await supabase.from('user_data').upsert({
      user_id: metaRef.current.owner,
      data: cloudPayload(wsRef.current),
      updated_at: new Date(metaRef.current.updatedAt || Date.now()).toISOString(),
    });
    if (!error) {
      metaRef.current = { ...metaRef.current, synced: metaRef.current.owner };
      write(META_KEY, metaRef.current);
    }
    setSyncState(error ? 'error' : 'ok');
    setSyncError(error?.message ?? '');
  }, [cloudPayload]);

  const pull = useCallback(
    async (userId: string) => {
      if (!supabase) return;
      setSyncState('loading');
      const { data, error } = await supabase.from('user_data').select('data, updated_at').eq('user_id', userId).maybeSingle();
      if (error) {
        setSyncState('error');
        setSyncError(error.message);
        return;
      }
      syncReady.current = true;
      const remoteAt = data ? new Date(data.updated_at).getTime() : 0;
      // Máy chưa từng đồng bộ tài khoản này thì bản đám mây luôn được ưu tiên.
      const firstTime = metaRef.current.synced !== userId;
      if (data && (firstTime || remoteAt > metaRef.current.updatedAt)) {
        if (firstTime) write(`${WS_KEY}.before-sync`, wsRef.current);
        const { profile, ...remote } = data.data as Partial<Workspace> & { profile?: Profiles[string] };
        const local = wsRef.current;
        const merged = hydrate(remote);
        merged.providers = merged.providers.map((p) => {
          const mine = local.providers.find((x) => x.id === p.id);
          return mine ? { ...p, apiKey: p.apiKey || mine.apiKey, used: mine.used, windowStart: mine.windowStart, cooldownUntil: mine.cooldownUntil } : p;
        });
        if (profile) {
          write(PROFILE_KEY, { ...read<Profiles>(PROFILE_KEY, {}), [userId]: profile });
          setAccount((a) => (a ? { ...a, name: profile.name || a.name, avatar: profile.avatar ?? a.avatar } : a));
        }
        metaRef.current = { owner: userId, updatedAt: remoteAt, synced: userId, unlocked: true };
        update(() => merged, false);
        setSyncState('ok');
      } else {
        await push();
      }
    },
    [push, update],
  );

  useEffect(() => {
    if (!supabase) {
      const id = read<string>(SESSION_KEY, '');
      const found = read<LocalAccount[]>(ACCOUNTS_KEY, []).find((a) => a.id === id);
      if (found) {
        claimWorkspace(found.id);
        const profile = read<Profiles>(PROFILE_KEY, {})[found.id];
        setAccount({ id: found.id, email: found.email, name: profile?.name || found.email.split('@')[0], avatar: profile?.avatar ?? '', source: 'local' });
      }
      return;
    }
    let currentId = '';
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      const user = session?.user;
      if (!user) {
        currentId = '';
        syncReady.current = false;
        setAccount(null);
        setSyncState('off');
        lockKeys(); // gọi sau khi tắt đồng bộ để không đẩy khóa rỗng lên đám mây
        return;
      }
      if (user.id === currentId) return;
      currentId = user.id;
      syncReady.current = false;
      claimWorkspace(user.id);
      const profile = read<Profiles>(PROFILE_KEY, {})[user.id];
      setAccount({
        id: user.id,
        email: user.email ?? '',
        name: profile?.name || user.user_metadata?.display_name || (user.email ?? '').split('@')[0],
        avatar: profile?.avatar ?? '',
        source: 'supabase',
      });
      // Không gọi Supabase trực tiếp trong callback để tránh treo khóa phiên.
      setTimeout(() => void pull(user.id), 0);
    });
    return () => data.subscription.unsubscribe();
  }, [claimWorkspace, lockKeys, pull]);

  useEffect(() => {
    if (!supabase || !account || !syncReady.current) return;
    const t = setTimeout(() => void push(), 1500);
    return () => clearTimeout(t);
  }, [ws, account, push]);

  const signIn = async (email: string, password: string) => {
    if (supabase) {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw new Error(error.message === 'Invalid login credentials' ? 'Sai email hoặc mật khẩu.' : error.message);
      return '';
    }
    const list = read<LocalAccount[]>(ACCOUNTS_KEY, []);
    const found = list.find((a) => a.email === email.toLowerCase());
    if (!found || (await hashPassword(password, found.salt)) !== found.hash) throw new Error('Sai email hoặc mật khẩu.');
    startLocal(found);
    return '';
  };

  const startLocal = (a: LocalAccount) => {
    claimWorkspace(a.id);
    write(SESSION_KEY, a.id);
    const profile = read<Profiles>(PROFILE_KEY, {})[a.id];
    setAccount({ id: a.id, email: a.email, name: profile?.name || a.email.split('@')[0], avatar: profile?.avatar ?? '', source: 'local' });
  };

  const signUp = async (email: string, password: string) => {
    if (supabase) {
      const { data, error } = await supabase.auth.signUp({ email, password });
      if (error) throw new Error(error.message);
      return data.session ? '' : 'Đã gửi email xác nhận. Hãy mở email rồi đăng nhập.';
    }
    const list = read<LocalAccount[]>(ACCOUNTS_KEY, []);
    const mail = email.toLowerCase();
    if (list.some((a) => a.email === mail)) throw new Error('Email này đã có tài khoản trên trình duyệt.');
    const salt = uid();
    const created = { id: uid(), email: mail, salt, hash: await hashPassword(password, salt) };
    write(ACCOUNTS_KEY, [...list, created]);
    startLocal(created);
    return '';
  };

  const signOut = async () => {
    if (supabase) {
      await push();
      await supabase.auth.signOut();
    } else {
      write(SESSION_KEY, '');
      setAccount(null);
      lockKeys();
    }
    toast('Đã đăng xuất');
  };

  const saveProfile = async (patch: { name?: string; avatar?: string }) => {
    if (!account) return;
    const next = { ...account, ...patch };
    if (!write(PROFILE_KEY, { ...read<Profiles>(PROFILE_KEY, {}), [account.id]: { name: next.name, avatar: next.avatar } }))
      throw new Error('Bộ nhớ trình duyệt đã đầy.');
    setAccount(next);
    if (supabase && patch.name !== undefined) {
      const { error } = await supabase.auth.updateUser({ data: { display_name: patch.name } });
      if (error) throw new Error(error.message);
    }
    update((w) => ({ ...w }));
  };

  const changePassword = async (current: string, nextPassword: string) => {
    if (!account) return;
    if (supabase) {
      const check = await supabase.auth.signInWithPassword({ email: account.email, password: current });
      if (check.error) throw new Error('Mật khẩu hiện tại không đúng.');
      const { error } = await supabase.auth.updateUser({ password: nextPassword });
      if (error) throw new Error(error.message);
      return;
    }
    const list = read<LocalAccount[]>(ACCOUNTS_KEY, []);
    const found = list.find((a) => a.id === account.id);
    if (!found || (await hashPassword(current, found.salt)) !== found.hash) throw new Error('Mật khẩu hiện tại không đúng.');
    const salt = uid();
    const hash = await hashPassword(nextPassword, salt);
    write(ACCOUNTS_KEY, list.map((a) => (a.id === found.id ? { ...a, salt, hash } : a)));
  };

  return useMemo(
    () => ({
      ws, wsRef, update, patchProvider, now,
      page, settingsTab, setSettingsTab, go,
      toasts, toast, copy, dark, toggleDark,
      draft, setDraft, customerMessage, setCustomerMessage, intent, setIntent,
      sessions, setSessions, busy, setBusy,
      account, signIn, signUp, signOut, saveProfile, changePassword, syncState, syncError,
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ws, now, page, settingsTab, toasts, dark, draft, customerMessage, intent, sessions, busy, account, syncState, syncError],
  );
}

const Ctx = createContext<ReturnType<typeof useAppState> | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const state = useAppState();
  return <Ctx.Provider value={state}>{children}</Ctx.Provider>;
}

export const useApp = () => useContext(Ctx)!;
