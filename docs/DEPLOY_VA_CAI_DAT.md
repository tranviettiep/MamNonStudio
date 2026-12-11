# Hướng dẫn Deploy Online (Vercel), Cron chống ngủ Supabase & Cài Plugin Antigravity

## 1. Deploy Web App Online miễn phí lên Vercel
File cấu hình [vercel.json](../vercel.json) đã được thiết lập sẵn ở thư mục gốc của dự án (build từ monorepo `apps/web/dist` và cấu hình rewrite cho SPA + PWA).

1. Đẩy thư mục `f:\Projects\MamNonStudio` lên 1 kho GitHub **Private** (file `.env` và `.env.local` đã nằm trong `.gitignore`).
2. Vào [vercel.com](https://vercel.com) → **Add New → Project** → chọn repo `MamNonStudio`.
3. Giữ nguyên **Root Directory** ở gốc repo (`.` — vì `vercel.json` đã khai báo `buildCommand: "npm run build:web"` và `outputDirectory: "apps/web/dist"`).
4. Trong mục **Environment Variables**, thêm 2 biến công khai:
   - `VITE_SUPABASE_URL` = `https://pfolsfadcmtbjnydvrpq.supabase.co`
   - `VITE_SUPABASE_PUBLISHABLE_KEY` = `sb_publishable_hETO5FxXym8HbS7ulMMb1A_Z-Xvb6el`
5. Bấm **Deploy**. Sau ~1 phút bạn sẽ có link HTTPS cố định (chạy mượt Webcam MediaPipe & cài PWA lên laptop lớp học).

---

## 2. Kích hoạt Cron giữ Supabase Free không bị ngủ sau 7 ngày
Workflow [.github/workflows/supabase-keepalive.yml](../.github/workflows/supabase-keepalive.yml) đã được tạo sẵn, tự động ping Supabase mỗi 4 ngày lúc 09:00 sáng giờ Việt Nam.

Để kích hoạt trên GitHub:
1. Mở repo GitHub → **Settings → Secrets and variables → Actions → New repository secret**.
2. Thêm 2 secret:
   - `SUPABASE_URL`: `https://pfolsfadcmtbjnydvrpq.supabase.co`
   - `SUPABASE_PUBLISHABLE_KEY`: `sb_publishable_hETO5FxXym8HbS7ulMMb1A_Z-Xvb6el`
3. Vào tab **Actions** → chọn **Supabase Keep-Alive** → bấm **Run workflow** để thử nghiệm ngay 1 lần.

---

## 3. Cài đặt & kết nối Plugin `mamnon-studio` trong Antigravity (1 lần duy nhất)
Plugin đã được đóng gói và cài vào `C:\Users\MSI\.gemini\config\plugins\mamnon-studio`.

Để nối tài khoản cô giáo (`nb.tranviettiep@gmail.com`) từ Antigravity sang Supabase theo chuẩn RLS an toàn (không cần dùng `service_role key`):
1. Mở PowerShell tại `f:\Projects\MamNonStudio` và chạy:
   ```powershell
   .\scripts\setup-antigravity-plugin.ps1 -TeacherEmail "nb.tranviettiep@gmail.com"
   ```
   *(Script sẽ hỏi mật khẩu tài khoản cô giáo một cách bảo mật và chỉ lưu cục bộ trong `%USERPROFILE%\.gemini\config\plugin-data\mamnon-studio\.env`.)*
2. Khởi động lại (Reload) Antigravity → bấm dấu **`+`** ở Side Pane bên phải → chọn **`MamNonStudio (35 tuần)`**.
3. **Thử nghiệm luồng AI khép kín:**
   - Trên Web App, bấm **Nâng cấp bằng AI** (hoặc **Sinh Trò chơi / Slide 16:9 / Phiếu BT**) ở bất kỳ bài giáo án nào → bấm **Gửi sang Antigravity**.
   - Nhìn sang Side Pane trong Antigravity → bấm **Làm mới** → hiện thẻ tím **"Có 1 yêu cầu mới gửi từ Web App"** → bấm **"Thực hiện yêu cầu mới nhất ngay"**.
   - Đợi Gemini Pro lưu xong → Web App trên trình duyệt **tự động cập nhật nội dung mới sau 1–2 giây**!
