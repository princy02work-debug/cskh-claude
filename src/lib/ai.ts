import type { ApiProvider } from '../types';
import { activeProvider, isCooling, isReady, remaining } from './quota';

export class ApiError extends Error {
  constructor(
    message: string,
    public status = 0,
    public retryAfter = 0,
  ) {
    super(message);
  }
  get isQuota() {
    return this.status === 429 || this.status === 402 || /quota|rate.?limit|resource.?exhausted/i.test(this.message);
  }
}

const base = (p: ApiProvider) => p.baseUrl.replace(/\/+$/, '');

const headers = (p: ApiProvider): Record<string, string> => {
  const key = p.apiKey.trim();
  const h: Record<string, string> = { 'Content-Type': 'application/json' };
  if (!key) return h;
  if (p.kind === 'gemini') h['x-goog-api-key'] = key;
  else h.Authorization = `Bearer ${key}`;
  return h;
};

async function request(url: string, init: RequestInit, timeout = 120000): Promise<any> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeout);
  try {
    const res = await fetch(url, { ...init, signal: ctrl.signal });
    const body = await res.json().catch(() => null);
    if (!res.ok) {
      const detail = body?.error?.message ?? body?.error ?? body?.message ?? body?.detail ?? res.statusText;
      const message = typeof detail === 'string' ? detail : JSON.stringify(detail);
      throw new ApiError(`${res.status}: ${message}`.slice(0, 300), res.status, Number(res.headers.get('retry-after')) || 0);
    }
    // OpenRouter có thể trả lỗi trong thân phản hồi dù HTTP 200.
    if (body?.error) throw new ApiError(String(body.error.message ?? body.error), Number(body.error.code) || 0);
    if (body === null) throw new ApiError('Phản hồi không phải JSON. Hãy kiểm tra Base URL.');
    return body;
  } catch (e) {
    if (e instanceof ApiError) throw e;
    if ((e as Error).name === 'AbortError') throw new ApiError('Quá thời gian chờ phản hồi.');
    throw new ApiError('Không kết nối được (mất mạng, sai Base URL hoặc nhà cung cấp chặn gọi từ trình duyệt).');
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchModels(p: ApiProvider): Promise<string[]> {
  if (!base(p)) throw new ApiError('Chưa nhập Base URL.');
  const init = { headers: headers(p) };
  let ids: string[] = [];

  if (p.kind === 'gemini') {
    let token = '';
    do {
      const body = await request(`${base(p)}/models?pageSize=1000${token ? `&pageToken=${encodeURIComponent(token)}` : ''}`, init, 20000);
      ids.push(
        ...(body.models ?? [])
          .filter((m: any) => m.supportedGenerationMethods?.includes('generateContent'))
          .map((m: any) => String(m.name).replace(/^models\//, ''))
          .filter((id: string) => !/tts|image|audio|embedding|robotics|computer-use/i.test(id)),
      );
      token = body.nextPageToken ?? '';
    } while (token);
  } else {
    // Danh sách OpenRouter là công khai: không gửi khóa để khóa sai không chặn việc tải model.
    const body = await request(`${base(p)}/models`, p.kind === 'openrouter' ? {} : init, 20000);
    const list: any[] = Array.isArray(body) ? body : (body.data ?? []);
    ids = list
      .filter((m) => m.active !== false && m.capabilities?.completion_chat !== false)
      .map((m) => String(m.id));
    if (p.kind === 'openrouter') ids = ['openrouter/free', ...ids.filter((id) => id.endsWith(':free'))];
    else if (p.kind === 'openai')
      ids = ids.filter((id) => /^(gpt|o\d|chat)/.test(id) && !/audio|realtime|tts|transcribe|image|search|instruct|embedding|moderation/.test(id));
    else ids = ids.filter((id) => !/whisper|tts|guard|orpheus|embed|moderation|ocr|transcribe/i.test(id));
  }

  const unique = [...new Set(ids)].sort((a, b) => (a === 'openrouter/free' ? -1 : b === 'openrouter/free' ? 1 : a.localeCompare(b)));
  if (!unique.length) throw new ApiError('Nhà cung cấp không trả về model nào phù hợp.');
  return unique;
}

/** Kiểm tra khóa thật sự hợp lệ rồi đồng bộ danh sách model. */
export async function verifyProvider(p: ApiProvider): Promise<string[]> {
  if (!p.apiKey.trim()) throw new ApiError('Chưa nhập API Key.');
  // Hai nhà cung cấp này có /models công khai nên phải gọi thêm endpoint cần xác thực.
  if (p.kind === 'openrouter') await request(`${base(p)}/key`, { headers: headers(p) }, 20000);
  if (p.kind === 'huggingface') await request('https://huggingface.co/api/whoami-v2', { headers: headers(p) }, 20000);
  return fetchModels(p);
}

export async function complete(p: ApiProvider, system: string, user: string): Promise<string> {
  if (p.kind === 'gemini') {
    const call = (plain: boolean) =>
      request(`${base(p)}/models/${encodeURIComponent(p.model)}:generateContent`, {
        method: 'POST',
        headers: headers(p),
        body: JSON.stringify(
          plain
            ? { contents: [{ role: 'user', parts: [{ text: `${system}\n\n${user}` }] }] }
            : {
                systemInstruction: { parts: [{ text: system }] },
                contents: [{ role: 'user', parts: [{ text: user }] }],
                generationConfig: { temperature: 0.9, responseMimeType: 'application/json' },
              },
        ),
      });
    let body: any;
    try {
      body = await call(false);
    } catch (e) {
      // Một số model (ví dụ Gemma) không nhận system instruction hoặc chế độ JSON.
      if (e instanceof ApiError && e.status === 400 && /instruction|mime|json|temperature/i.test(e.message)) body = await call(true);
      else throw e;
    }
    const text = (body.candidates?.[0]?.content?.parts ?? [])
      .filter((x: any) => !x.thought)
      .map((x: any) => x.text ?? '')
      .join('');
    if (!text) throw new ApiError('AI không trả về nội dung (có thể bị bộ lọc an toàn chặn).');
    return text;
  }

  const call = (temperature: boolean) =>
    request(`${base(p)}/chat/completions`, {
      method: 'POST',
      headers: headers(p),
      body: JSON.stringify({
        model: p.model,
        messages: [
          { role: 'system', content: system },
          { role: 'user', content: user },
        ],
        ...(temperature ? { temperature: 0.9 } : {}),
      }),
    });
  let body: any;
  try {
    body = await call(true);
  } catch (e) {
    if (e instanceof ApiError && e.status === 400 && /temperature/i.test(e.message)) body = await call(false);
    else throw e;
  }
  const content = body.choices?.[0]?.message?.content;
  const text = Array.isArray(content) ? content.map((c: any) => c.text ?? '').join('') : content;
  if (!text) throw new ApiError('AI không trả về nội dung.');
  return text;
}

export interface FailoverHooks {
  getProviders: () => ApiProvider[];
  onAttempt: (id: string) => void;
  onFail: (id: string, patch: Partial<ApiProvider>) => void;
  notify: (message: string) => void;
}

/** Gọi lần lượt theo thứ tự ưu tiên; bỏ qua API hết hạn mức hoặc đang tạm nghỉ. */
export async function runWithFailover<T>(
  hooks: FailoverHooks,
  run: (p: ApiProvider) => Promise<T>,
): Promise<{ value: T; provider: ApiProvider }> {
  const all = hooks.getProviders();
  const withKey = all.filter((p) => p.apiKey.trim());
  if (!withKey.length) throw new ApiError('Chưa có API Key nào. Vào Cài đặt → API AI để nhập và xác nhận khóa.');

  const queue = withKey.filter((p) => isReady(p));
  if (!queue.length) {
    const reasons = withKey.map((p) => `${p.name}: ${isCooling(p) ? 'đang tạm nghỉ' : remaining(p) <= 0 ? 'hết hạn mức' : 'chưa chọn model'}`);
    throw new ApiError(`Không còn API sẵn sàng (${reasons.join('; ')}).`);
  }

  const first = withKey[0];
  if (queue[0].id !== first.id) hooks.notify(`${first.name} chưa sẵn sàng, đang dùng ${queue[0].name}.`);

  const errors: string[] = [];
  for (let i = 0; i < queue.length; i++) {
    const p = queue[i];
    hooks.onAttempt(p.id);
    try {
      const value = await run(p);
      const after = hooks.getProviders();
      const current = after.find((x) => x.id === p.id);
      if (current && remaining(current) <= 0) {
        const next = activeProvider(after);
        if (next && next.id !== p.id) hooks.notify(`${p.name} đã chạm hạn mức. Lượt sau dùng ${next.name}.`);
      }
      return { value, provider: p };
    } catch (e) {
      const err = e instanceof ApiError ? e : new ApiError((e as Error).message);
      errors.push(`${p.name}: ${err.message}`);
      if (err.isQuota) {
        const daily = /per.?day|daily|PerDay/i.test(err.message);
        const seconds = err.retryAfter || (daily ? 3600 : 60);
        hooks.onFail(p.id, { cooldownUntil: Date.now() + seconds * 1000, statusMessage: err.message });
      } else if (err.status === 401 || err.status === 403) {
        hooks.onFail(p.id, { status: 'error', statusMessage: err.message });
      }
      const next = queue[i + 1];
      if (next) hooks.notify(`${p.name} ${err.isQuota ? 'hết hạn mức' : 'gặp lỗi'}, chuyển sang ${next.name}.`);
    }
  }
  throw new ApiError(errors.join('\n'));
}
