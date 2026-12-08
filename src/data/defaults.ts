import type { ApiProvider, Category, Knowledge, Language, LengthKey, ProviderKind, Rule, Tone, Workspace } from '../types';
import { instructionFor } from '../lib/language';

export const defaultLanguages = (): Language[] => [
  { id: 'en', code: 'en', name: 'Tiếng Anh', native: 'English', color: '#2563eb', instruction: instructionFor('en', 'English') },
  { id: 'tl', code: 'tl', name: 'Tiếng Philippines', native: 'Tagalog / Taglish', color: '#ea580c', instruction: instructionFor('tl', 'Filipino') },
  { id: 'es', code: 'es', name: 'Tiếng Tây Ban Nha', native: 'Español', color: '#e11d48', instruction: instructionFor('es', 'Spanish') },
];

export const defaultTones = (): Tone[] => [
  { id: 'polite', label: 'Lịch sự tiêu chuẩn', description: 'Chuyên nghiệp, nhã nhặn, trực tiếp.', instruction: 'Professional, courteous and direct. No exaggerated or flowery wording.' },
  { id: 'empathy', label: 'Đồng cảm / Xoa dịu', description: 'Khi khách bực bội hoặc lo lắng.', instruction: "Warm and calming. Acknowledge the customer's specific problem first, then give a concrete action. No empty apologies." },
  { id: 'concise', label: 'Ngắn gọn rõ ràng', description: 'Đi thẳng vào việc cần làm.', instruction: 'Concise and clear. Get straight to the action or information needed, while staying polite.' },
];

export const LENGTHS: { key: LengthKey; label: string; range: string; en: string }[] = [
  { key: 'short', label: 'Bình thường', range: '4–6 câu', en: '4 to 6 sentences' },
  { key: 'long', label: 'Dài', range: '7–11 câu', en: '7 to 11 sentences' },
  { key: 'xlong', label: 'Cực dài', range: '12–17 câu', en: '12 to 17 sentences' },
  { key: 'xxlong', label: 'Cực kì dài', range: '18–26 câu', en: '18 to 26 sentences' },
];

export const defaultRules = (): Rule[] =>
  [
    ['Không tự ý thêm thông tin', 'Không bịa thêm thông tin không có trong dữ liệu. Phân biệt rõ 4 trạng thái: Đã tiếp nhận / Đã chuyển bộ phận / Đã theo dõi thúc giục / Đã có kết quả. Không được nói trạng thái cao hơn trạng thái thực tế.'],
    ['Không bỏ sót thông tin', 'Khi viết lại, giữ đầy đủ mọi thông tin quan trọng trong bản gốc (số tiền, mã, thời gian, điều kiện, yêu cầu).'],
    ['Yêu cầu thông tin cụ thể', 'Nêu đúng thứ cần: Mã giao dịch, số tiền chính xác, biên lai rõ ngày/giờ/số tiền/trạng thái thành công, ảnh chụp rõ thông báo lỗi. Cấm hỏi chung chung. Cấm đòi lại thông tin khách đã cung cấp.'],
    ['Quy tắc yêu cầu chờ', 'Yêu cầu khách chờ không quá 3 lần mỗi phiên, tổng thời gian chờ không quá 5 phút. Không kết thúc phiên chưa giải quyết bằng một câu yêu cầu chờ.'],
    ['Xin lỗi & trấn an hợp lệ', 'Chống lỗi Lack of Empathy: thừa nhận đúng vấn đề cụ thể của khách và kèm hướng dẫn hoặc hành động xử lý thực tế.'],
    ['Không kết thúc bỏ lửng', 'Không kết thúc khi chưa giải quyết hoặc chưa nêu bước tiếp theo cụ thể.'],
    ['Không cam kết thiếu căn cứ', 'Không đưa ra thời hạn hoặc kết quả khi không có căn cứ trong kiến thức nghiệp vụ hay thông tin đã xác nhận.'],
  ].map(([title, content], i) => ({ id: `rule-${i + 1}`, title, content, enabled: true }));

export const defaultCategories = (): Category[] => [
  { id: 'style', name: 'Phong cách & quy trình' },
  { id: 'payment', name: 'Nạp / Rút tiền' },
  { id: 'balance', name: 'PayPal & Số dư' },
  { id: 'account', name: 'Khuyến mãi, Tài khoản & Trò chơi' },
  { id: 'other', name: 'Khác' },
];

export const defaultKnowledge = (): Knowledge[] => [
  {
    id: 'kb-style',
    title: 'Phong cách viết, trình bày & quy trình 5 bước CSR',
    categoryId: 'style',
    enabled: true,
    content: `PHONG CÁCH
- Đoạn văn tự nhiên, lịch sự, đi thẳng vào vấn đề; ưu tiên đúng Chat Valid hơn hoa mỹ.
- Không tự đánh số 1-2-3, không lạm dụng in đậm trừ khi được yêu cầu.
- Dùng "Dear Valued Customer," khi phù hợp (thư, thông báo, phản hồi trang trọng).

QUY TRÌNH 5 BƯỚC
1. Chào và ghi nhận đúng vấn đề khách đang gặp.
2. Làm rõ: xác định điều còn thiếu, không hỏi lại điều khách đã gửi.
3. Thu thập thông tin / bằng chứng cụ thể.
4. Hướng dẫn hoặc thực hiện hành động xử lý đúng nghiệp vụ.
5. Chốt trạng thái hiện tại và bước tiếp theo rõ ràng.`,
  },
  {
    id: 'kb-payment',
    title: 'Nghiệp vụ Deposit & Withdrawal',
    categoryId: 'payment',
    enabled: true,
    content: `NẠP TIỀN (DEPOSIT)
- Khi cần kiểm tra: xin biên lai rõ ngày, giờ, số tiền (và trạng thái thành công), kèm mã giao dịch nếu có.
- Lỗi mạng / IP: hướng dẫn khách chờ 10–15 phút rồi thử lại.
- Nhắc khách không tạo nhiều lệnh liên tiếp.

RÚT TIỀN (WITHDRAWAL)
- Phân biệt rõ trạng thái: Pending / Completed / Thất bại / Đã hủy.
- Mốc 3–5 ngày cho trường hợp hủy lệnh rút CHỈ nêu khi đã được xác nhận.
- Hướng dẫn khách kiểm tra tại mục Withdrawal History.`,
  },
  {
    id: 'kb-balance',
    title: 'PayPal Pending/Unclaimed & Available/Non-Available Balance',
    categoryId: 'balance',
    enabled: true,
    content: `PAYPAL PENDING / UNCLAIMED
- Hướng dẫn khách kiểm tra email, kể cả thư mục Spam / Junk.
- Khoản chưa nhận được hoàn lại sau 30 ngày (chỉ nêu khi trường hợp áp dụng).

AVAILABLE / NON-AVAILABLE BALANCE
- Hướng dẫn kiểm tra: Transaction Records → Rollover.
- Trạng thái In Progress nghĩa là yêu cầu vòng cược đang được tính.
- Không giới hạn thời gian hoàn thành; không cần nạp thêm.`,
  },
  {
    id: 'kb-account',
    title: 'Khuyến mãi, Tài khoản / Trò chơi & Liên kết phương thức rút tiền',
    categoryId: 'account',
    enabled: true,
    content: `KHUYẾN MÃI
- Kiểm tra tại Betting History và Transaction Records → Bonus.
- Điều kiện VIP 3 chỉ nêu khi đúng chương trình có yêu cầu này.
- Trường hợp chương trình yêu cầu, hướng khách liên hệ quản trị viên qua WhatsApp.

TÀI KHOẢN / TRÒ CHƠI
- Username là cố định, không thể đổi.
- Kết quả trò chơi là ngẫu nhiên; không hoàn tiền cược thua.

LIÊN KẾT PHƯƠNG THỨC RÚT TIỀN
- Đường dẫn: Withdraw → Add account number.
- Không cần KYC. Khách không tự xóa được tài khoản đã liên kết.
- Mỗi bộ thông tin chỉ dùng cho 1 tài khoản.`,
  },
];

export const BASE_URLS: Record<ProviderKind, string> = {
  gemini: 'https://generativelanguage.googleapis.com/v1beta',
  openai: 'https://api.openai.com/v1',
  groq: 'https://api.groq.com/openai/v1',
  openrouter: 'https://openrouter.ai/api/v1',
  mistral: 'https://api.mistral.ai/v1',
  huggingface: 'https://router.huggingface.co/v1',
  custom: '',
};

export const KIND_LABELS: Record<ProviderKind, string> = {
  gemini: 'Google Gemini',
  openai: 'OpenAI (ChatGPT)',
  groq: 'Groq',
  openrouter: 'OpenRouter',
  mistral: 'Mistral',
  huggingface: 'Hugging Face',
  custom: 'Tương thích OpenAI',
};

export const makeProvider = (id: string, name: string, kind: ProviderKind, model: string, limit: number, window: 'day' | 'minute'): ApiProvider => ({
  id,
  name,
  kind,
  baseUrl: BASE_URLS[kind],
  apiKey: '',
  model,
  models: model ? [model] : [],
  limit,
  window,
  used: 0,
  windowStart: Date.now(),
  cooldownUntil: 0,
  status: 'unverified',
  statusMessage: '',
  syncedAt: 0,
});

// Hạn mức là bộ đếm cục bộ để cảnh báo sớm; chỉnh lại theo gói thực tế của từng tài khoản.
export const defaultProviders = (): ApiProvider[] => [
  makeProvider('gemini', 'Google Gemini API', 'gemini', 'gemini-3.5-flash-lite', 500, 'day'),
  makeProvider('openai', 'Chat GPT API', 'openai', 'gpt-6-luna', 200, 'day'),
  makeProvider('groq', 'Groq API', 'groq', 'openai/gpt-oss-120b', 30, 'minute'),
  makeProvider('openrouter', 'OpenRouter Free', 'openrouter', 'openrouter/free', 50, 'day'),
  makeProvider('mistral', 'Mistral / Hugging Face', 'mistral', 'mistral-small-latest', 500, 'day'),
];

export const defaultWorkspace = (): Workspace => ({
  languages: defaultLanguages(),
  tones: defaultTones(),
  rules: defaultRules(),
  categories: defaultCategories(),
  knowledge: defaultKnowledge(),
  providers: defaultProviders(),
  history: [],
  templates: [],
  used: [],
  prefs: { langId: 'en', toneId: 'polite', length: 'short', mode: 'rewrite', keysLocalOnly: false },
});

export const CHATGPT_PROMPT = `Bạn hãy tổng hợp lại toàn bộ những gì bạn biết về cách tôi làm việc trong vai trò nhân viên Chăm sóc Khách hàng, dựa trên lịch sử trò chuyện giữa chúng ta.

Trình bày bằng tiếng Việt, ngắn gọn, theo đúng các mục sau:
1. Phong cách viết: giọng điệu, độ dài, cách mở đầu và kết thúc, những cụm từ tôi hay dùng.
2. Những điều tôi thường yêu cầu bạn sửa hoặc tránh.
3. Quy trình xử lý từng loại vấn đề (nạp, rút, khuyến mãi, tài khoản, trò chơi...).
4. Các quy định nghiệp vụ, mốc thời gian, đường dẫn thao tác tôi đã cung cấp.
5. 10 câu trả lời mẫu tiêu biểu nhất (giữ nguyên ngôn ngữ gốc).

Quy tắc: chỉ ghi những gì thật sự có trong lịch sử, không suy đoán; mục nào không có thì ghi "Chưa có dữ liệu". Xóa mọi thông tin cá nhân của khách hàng (tên, email, số điện thoại, mã giao dịch, số tài khoản).`;
