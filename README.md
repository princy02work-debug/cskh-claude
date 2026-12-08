# ChatPro CSKH

Công cụ soạn câu trả lời cho nhân viên CSKH: React, TypeScript, Tailwind CSS, Vite, lucide-react, Supabase.

## Chạy trên máy

Cần Node.js 18 trở lên.

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # kiểm tra kiểu và build ra thư mục dist
npm run preview
```

Sau khi mở web: **Cài đặt → API AI**, dán ít nhất một API Key rồi bấm **Xác nhận**.

## Supabase (tùy chọn)

1. Tạo dự án tại supabase.com.
2. Chạy `supabase/schema.sql` trong SQL Editor.
3. Điền `.env` (xem `.env.example`), chỉ dùng khóa **anon / publishable**, rồi chạy lại.
4. Authentication → Providers → Email: bật. Nên **tắt cho phép tự đăng ký** và tự mời nhân viên nếu web công khai.
5. Authentication → URL Configuration: đặt Site URL là địa chỉ web đã triển khai.

Khi chưa cấu hình, tài khoản và dữ liệu chỉ nằm trên trình duyệt (phiên cục bộ).

## Triển khai

- **Vercel**: import kho mã, thêm `VITE_SUPABASE_URL` và `VITE_SUPABASE_ANON_KEY` trong Environment Variables.
- **Netlify**: tương tự, khai báo biến trong Site settings.

`.env` nằm trong `.gitignore` nên không được đẩy lên kho mã.

## Cần biết khi vận hành

- **API Key được gọi thẳng từ trình duyệt** và lưu trong LocalStorage. Khóa lưu theo tài khoản: đăng xuất thì gỡ khỏi app, đăng nhập lại thì hiện. Người rành kỹ thuật dùng chung máy vẫn đọc được từ LocalStorage. Đồng bộ sang máy khác cần Supabase và tắt tùy chọn “Ưu tiên lưu cục bộ”. Nếu dùng khóa chung của công ty, nên chuyển lời gọi AI qua máy chủ trung gian (ví dụ Supabase Edge Function).
- **Dữ liệu khách hàng**: tin nhắn dán vào được gửi tới nhà cung cấp AI. Một số gói miễn phí dùng nội dung để huấn luyện. Nên xóa thông tin cá nhân và kiểm tra chính sách công ty. Lịch sử cũng lưu nội dung này.
- **Điều khoản nhà cung cấp**: kiểm tra điều khoản sử dụng của từng nhà cung cấp AI đối với lĩnh vực cá cược.
- **Hạn mức** hiển thị là bộ đếm cục bộ, bạn tự đặt theo gói thực tế.
- **Gọi từ trình duyệt**: nếu một nhà cung cấp chặn CORS, nút Xác nhận sẽ báo không kết nối được.
- **Hugging Face**: ở thẻ “Mistral / Hugging Face”, đổi mục Nhà cung cấp sang Hugging Face.
- **Kiểm tra ngôn ngữ**: phát hiện tiếng Việt, chữ Hán và chữ viết lạ khá chắc; việc pha trộn giữa các ngôn ngữ chữ Latinh chỉ là ước lượng. Nhân viên vẫn cần đọc lại trước khi gửi.
- **Đồng bộ**: bản ghi sau cùng thắng; không nên sửa cùng lúc trên hai máy. Máy đăng nhập lần đầu sẽ lấy dữ liệu đám mây.
- **Kiến thức nghiệp vụ mặc định** (`src/data/defaults.ts`) cần được trưởng nhóm rà soát trước khi dùng.

## Cấu trúc

```
src/
  App.tsx, main.tsx, store.tsx, types.ts
  data/defaults.ts      Ngôn ngữ, giọng điệu, quy tắc, kiến thức, API mặc định
  lib/                  prompt, ai (failover), quota, langCheck, language, style, supabase
  components/           TopBar, ui, ApiSettings, ContentSettings, AccountSettings
  pages/                Trực chat, Trí tuệ AI, Lịch sử, Kho mẫu, Cài đặt
supabase/schema.sql
```
