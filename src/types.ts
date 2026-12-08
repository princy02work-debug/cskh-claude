export type Mode = 'rewrite' | 'reply';
export type LengthKey = 'short' | 'long' | 'xlong' | 'xxlong';
export type PageKey = 'chat' | 'brain' | 'history' | 'templates' | 'settings';
export type SettingsTab = 'api' | 'languages' | 'tones' | 'rules' | 'data' | 'account';

export interface Language {
  id: string;
  code: string;
  name: string;
  native: string;
  color: string;
  instruction: string;
}

export interface Tone {
  id: string;
  label: string;
  description: string;
  instruction: string;
}

export interface Rule {
  id: string;
  title: string;
  content: string;
  enabled: boolean;
}

export interface Category {
  id: string;
  name: string;
}

export interface Knowledge {
  id: string;
  title: string;
  categoryId: string;
  content: string;
  enabled: boolean;
}

export type ProviderKind = 'gemini' | 'openai' | 'groq' | 'openrouter' | 'mistral' | 'huggingface' | 'custom';

export interface ApiProvider {
  id: string;
  name: string;
  kind: ProviderKind;
  baseUrl: string;
  apiKey: string;
  model: string;
  models: string[];
  limit: number;
  window: 'day' | 'minute';
  used: number;
  windowStart: number;
  cooldownUntil: number;
  status: 'unverified' | 'ok' | 'error';
  statusMessage: string;
  syncedAt: number;
}

export interface Option {
  text: string;
  backVi: string;
}

export interface ExtraItem {
  text: string;
  vi: string;
}

export interface Extras {
  clarify: ExtraItem[];
  reassure: ExtraItem[];
  nextStep: ExtraItem[];
}

export interface Understanding {
  translation: string;
  summary: string;
}

export interface Generation {
  understanding?: Understanding;
  options: Option[];
  extras: Extras;
}

/** Ảnh chụp ngôn ngữ tại thời điểm tạo, để nhãn vẫn đúng khi ngôn ngữ bị xóa. */
export type LangTag = Pick<Language, 'code' | 'name' | 'color'>;

export interface HistoryEntry {
  id: string;
  at: number;
  mode: Mode;
  lang: LangTag;
  length: LengthKey;
  toneLabel: string;
  input: string;
  intent: string;
  providerName: string;
  model: string;
  result: Generation;
  used: string[];
}

export interface Template {
  id: string;
  at: number;
  mode: Mode;
  lang: LangTag;
  title: string;
  text: string;
  backVi: string;
}

export interface UsedSentence {
  text: string;
  at: number;
  mode: Mode;
  lang: string;
  tone: string;
  length: LengthKey;
}

export interface Workspace {
  languages: Language[];
  tones: Tone[];
  rules: Rule[];
  categories: Category[];
  knowledge: Knowledge[];
  providers: ApiProvider[];
  history: HistoryEntry[];
  templates: Template[];
  used: UsedSentence[];
  prefs: { langId: string; toneId: string; length: LengthKey; mode: Mode; keysLocalOnly: boolean };
}

export interface Account {
  id: string;
  email: string;
  name: string;
  avatar: string;
  source: 'supabase' | 'local';
}
