/**
 * Kiểm tra tự động đầu ra AI theo ràng buộc ngôn ngữ cứng.
 * Chữ viết (Việt, Hán, Thái, Hàn...) được phát hiện chắc chắn; việc pha trộn giữa
 * các ngôn ngữ cùng dùng chữ Latinh chỉ là ước lượng theo từ đặc trưng.
 */

const UI_TERMS =
  /(Withdrawal History|Betting History|Transaction Records|Add account number|Dear Valued Customer|In Progress|Available Balance|Non-Available Balance|Rollover|Pending|Unclaimed|Completed|Withdraw|Bonus|Username|PayPal|WhatsApp|VIP|Spam|Junk|KYC|Email|ID)/gi;

const SCRIPTS: Record<string, RegExp> = {
  'chữ Thái': /\p{Script=Thai}/u,
  'chữ Hàn': /\p{Script=Hangul}/u,
  'chữ Nhật (Kana)': /[\p{Script=Hiragana}\p{Script=Katakana}]/u,
  'chữ Kirin': /\p{Script=Cyrillic}/u,
  'chữ Ả Rập': /\p{Script=Arabic}/u,
  'chữ Devanagari': /\p{Script=Devanagari}/u,
  'chữ Bengal': /\p{Script=Bengali}/u,
  'chữ Khmer': /\p{Script=Khmer}/u,
  'chữ Lào': /\p{Script=Lao}/u,
  'chữ Miến': /\p{Script=Myanmar}/u,
  'chữ Hy Lạp': /\p{Script=Greek}/u,
  'chữ Do Thái': /\p{Script=Hebrew}/u,
};

const OWN_SCRIPT: Record<string, string> = {
  th: 'chữ Thái', ko: 'chữ Hàn', ja: 'chữ Nhật (Kana)', ru: 'chữ Kirin', uk: 'chữ Kirin', bg: 'chữ Kirin',
  sr: 'chữ Kirin', kk: 'chữ Kirin', mn: 'chữ Kirin', ar: 'chữ Ả Rập', fa: 'chữ Ả Rập', ur: 'chữ Ả Rập',
  hi: 'chữ Devanagari', mr: 'chữ Devanagari', ne: 'chữ Devanagari', bn: 'chữ Bengal', km: 'chữ Khmer',
  lo: 'chữ Lào', my: 'chữ Miến', el: 'chữ Hy Lạp', he: 'chữ Do Thái',
};

const MARKERS: Record<string, string[]> = {
  en: ['the', 'your', 'you', 'we', 'please', 'with', 'this', 'have', 'will', 'our', 'is', 'are', 'and'],
  es: ['usted', 'su', 'por', 'favor', 'gracias', 'hemos', 'estamos', 'para', 'pero', 'cuenta', 'nuestro', 'el', 'los'],
  tl: ['po', 'ang', 'ng', 'mga', 'ninyo', 'namin', 'kayo', 'salamat', 'pakiusap', 'inyong', 'upang', 'hindi'],
  pt: ['você', 'obrigado', 'não', 'uma', 'nós', 'seu', 'sua', 'estamos', 'então'],
  fr: ['vous', 'nous', 'votre', 'merci', 'veuillez', 'est', 'avec', 'pour'],
  id: ['anda', 'kami', 'terima', 'kasih', 'mohon', 'dengan', 'untuk', 'yang', 'tidak'],
};
const LANG_NAMES: Record<string, string> = { en: 'tiếng Anh', es: 'tiếng Tây Ban Nha', tl: 'tiếng Tagalog', pt: 'tiếng Bồ Đào Nha', fr: 'tiếng Pháp', id: 'tiếng Indonesia' };
/** Các cặp ngôn ngữ chia sẻ nhiều từ, không so với nhau để tránh báo nhầm. */
const RELATED: string[][] = [['es', 'pt'], ['id', 'ms']];

const VI_CHARS = /[Ạ-ỹơƠưƯ]/;
const VI_CHARS_EXTRA = /[đĐăĂ]/;
const VI_WORDS = /(?<![\p{L}])(không|khách hàng|chúng tôi|vui lòng|cảm ơn|giao dịch|tài khoản|xin lỗi)(?![\p{L}])/iu;

export function checkLanguage(raw: string, code: string): string[] {
  const issues: string[] = [];
  const text = raw.normalize('NFC');

  const allowsExtra = ['ro', 'hr', 'bs', 'sr'].includes(code);
  if (VI_CHARS.test(text) || (!allowsExtra && VI_CHARS_EXTRA.test(text)) || VI_WORDS.test(text)) issues.push('Dính tiếng Việt');

  const hasHan = /\p{Script=Han}/u.test(text);
  if (hasHan && (code !== 'ja' || !/[\p{Script=Hiragana}\p{Script=Katakana}]/u.test(text))) issues.push('Dính tiếng Trung (chữ Hán)');

  const own = OWN_SCRIPT[code];
  for (const [label, re] of Object.entries(SCRIPTS)) if (label !== own && re.test(text)) issues.push(`Dính ${label}`);

  const body = text.replace(UI_TERMS, ' ');
  if (own) {
    const letters = body.match(/\p{L}/gu)?.length ?? 0;
    const latin = body.match(/\p{Script=Latin}/gu)?.length ?? 0;
    if (letters > 15 && latin / letters > 0.35) issues.push('Pha quá nhiều chữ Latinh');
    return issues;
  }

  const mixed = new Set<string>();
  for (const sentence of body.split(/(?<=[.!?\n])\s+/)) {
    const words = sentence.toLowerCase().match(/\p{L}+/gu) ?? [];
    const score = (lang: string) => words.filter((w) => MARKERS[lang]?.includes(w)).length;
    const mine = score(code);
    for (const other of Object.keys(MARKERS)) {
      if (other === code) continue;
      if (code === 'tl' && other === 'en') continue; // Taglish được phép dùng tiếng Anh
      if (RELATED.some((p) => p.includes(code) && p.includes(other))) continue;
      const s = score(other);
      if (s >= (MARKERS[code] ? 3 : 4) && s > mine) mixed.add(LANG_NAMES[other]);
    }
  }
  mixed.forEach((m) => issues.push(`Có vẻ pha ${m}`));
  return issues;
}
