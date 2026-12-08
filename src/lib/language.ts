import type { Language } from '../types';
import { stripAccents, uid } from './utils';

const PALETTE = ['#7c3aed', '#059669', '#ca8a04', '#0891b2', '#9333ea', '#65a30d', '#c026d3', '#475569', '#b45309', '#0f766e'];

/** [mã ISO, tên tiếng Việt, tên bản địa, màu nhãn, bí danh...] */
const KNOWN: [string, string, string, string, ...string[]][] = [
  ['en', 'Tiếng Anh', 'English', '#2563eb', 'anh', 'english'],
  ['tl', 'Tiếng Philippines', 'Tagalog / Taglish', '#ea580c', 'philippines', 'philippin', 'tagalog', 'taglish', 'filipino', 'fil'],
  ['es', 'Tiếng Tây Ban Nha', 'Español', '#e11d48', 'tay ban nha', 'spanish', 'espanol', 'tbn'],
  ['th', 'Tiếng Thái', 'ไทย', '#7c3aed', 'thai', 'thai lan', 'thailand'],
  ['id', 'Tiếng Indonesia', 'Bahasa Indonesia', '#059669', 'indonesia', 'indonesian', 'indo'],
  ['pt', 'Tiếng Bồ Đào Nha', 'Português', '#16a34a', 'bo dao nha', 'portuguese', 'portugues', 'brazil', 'brasil', 'bdn'],
  ['ja', 'Tiếng Nhật', '日本語', '#db2777', 'nhat', 'nhat ban', 'japanese', 'japan'],
  ['ko', 'Tiếng Hàn', '한국어', '#0891b2', 'han', 'han quoc', 'korean', 'korea'],
  ['fr', 'Tiếng Pháp', 'Français', '#4338ca', 'phap', 'french', 'francais'],
  ['de', 'Tiếng Đức', 'Deutsch', '#ca8a04', 'duc', 'german', 'deutsch'],
  ['it', 'Tiếng Ý', 'Italiano', '#15803d', 'y', 'italian', 'italiano', 'italia'],
  ['ru', 'Tiếng Nga', 'Русский', '#b91c1c', 'nga', 'russian'],
  ['ms', 'Tiếng Mã Lai', 'Bahasa Melayu', '#0d9488', 'ma lai', 'malaysia', 'malay'],
  ['hi', 'Tiếng Hindi', 'हिन्दी', '#d97706', 'hindi', 'an do', 'india'],
  ['bn', 'Tiếng Bengal', 'বাংলা', '#166534', 'bengal', 'bengali', 'bangladesh'],
  ['ar', 'Tiếng Ả Rập', 'العربية', '#065f46', 'a rap', 'arabic'],
  ['tr', 'Tiếng Thổ Nhĩ Kỳ', 'Türkçe', '#be123c', 'tho nhi ky', 'turkish'],
  ['km', 'Tiếng Khmer', 'ខ្មែរ', '#92400e', 'khmer', 'campuchia', 'cambodia'],
  ['lo', 'Tiếng Lào', 'ລາວ', '#1d4ed8', 'lao'],
  ['my', 'Tiếng Miến Điện', 'မြန်မာ', '#a16207', 'mien dien', 'myanmar', 'burmese'],
  ['nl', 'Tiếng Hà Lan', 'Nederlands', '#c2410c', 'ha lan', 'dutch'],
  ['pl', 'Tiếng Ba Lan', 'Polski', '#9f1239', 'ba lan', 'polish'],
];

const BLOCKED = ['vi', 'zh', 'yue'];
const BLOCKED_NAMES = ['viet', 'viet nam', 'vietnamese', 'trung', 'trung quoc', 'chinese', 'mandarin', 'quang dong', 'cantonese', 'hoa'];

export const instructionFor = (code: string, english: string) => {
  if (code === 'tl')
    return 'Write natural Filipino customer-service Taglish: Tagalog sentences with common English support terms, polite with "po"/"opo". No other languages.';
  if (code === 'es') return 'Write only in neutral Latin American Spanish, using formal "usted".';
  if (code === 'en') return 'Write only in clear, natural international English.';
  return `Write only in natural, polite ${english}, using its native script. Do not mix in any other language.`;
};

const englishName = (code: string) => {
  try {
    return new Intl.DisplayNames(['en'], { type: 'language' }).of(code) ?? code;
  } catch {
    return code;
  }
};

const normalize = (input: string) => stripAccents(input).replace(/^(tieng|ngon ngu)\s+/, '').trim();

/** Tra mã ISO 639-1 từ tên tiếng Anh / tiếng Việt / bản địa bằng Intl. */
function findByIntl(q: string): string | null {
  const letters = 'abcdefghijklmnopqrstuvwxyz';
  const locales = ['en', 'vi'];
  const names = locales.map((l) => new Intl.DisplayNames([l], { type: 'language', fallback: 'none' }));
  for (const a of letters)
    for (const b of letters) {
      const code = a + b;
      const candidates = names.map((n) => n.of(code));
      try {
        candidates.push(new Intl.DisplayNames([code], { type: 'language', fallback: 'none' }).of(code));
      } catch {
        /* locale không hỗ trợ */
      }
      if (candidates.some((c) => c && normalize(c) === q)) return code;
    }
  return null;
}

export type ResolveResult = { ok: true; language: Language } | { ok: false; error: string };

export function resolveLanguage(input: string, existing: Language[]): ResolveResult {
  const q = normalize(input);
  if (!q) return { ok: false, error: 'Hãy nhập tên ngôn ngữ.' };
  const blockedMsg = 'Tiếng Việt và Tiếng Trung bị khóa theo ràng buộc ngôn ngữ cứng.';
  if (BLOCKED_NAMES.includes(q) || BLOCKED.includes(q)) return { ok: false, error: blockedMsg };

  let known = KNOWN.find(([code, vi, native, , ...alias]) => [code, normalize(vi), stripAccents(native), ...alias].includes(q));
  const code = known?.[0] ?? findByIntl(q);
  if (!code) return { ok: false, error: `Không nhận ra ngôn ngữ “${input.trim()}”. Hãy thử tên tiếng Anh hoặc mã ISO.` };
  if (BLOCKED.includes(code)) return { ok: false, error: blockedMsg };
  if (existing.some((l) => l.code === code)) return { ok: false, error: 'Ngôn ngữ này đã có trong danh sách.' };
  known ??= KNOWN.find((k) => k[0] === code);

  const english = englishName(code);
  let native = english;
  let vi = english;
  try {
    native = new Intl.DisplayNames([code], { type: 'language' }).of(code) ?? english;
    vi = new Intl.DisplayNames(['vi'], { type: 'language' }).of(code) ?? english;
  } catch {
    /* giữ tên tiếng Anh */
  }
  const color = known?.[3] ?? PALETTE[existing.length % PALETTE.length];
  return {
    ok: true,
    language: {
      id: uid(),
      code,
      name: known?.[1] ?? vi,
      native: known?.[2] ?? native,
      color,
      instruction: instructionFor(code, english),
    },
  };
}

export const languageEnglishName = englishName;
