---
name: mamnon-studio
description: Soạn và nâng cấp Kế hoạch chủ đề, Kế hoạch tuần, Kế hoạch ngày, Giáo án chi tiết, Trò chơi 12 chặng, Slide HTML 16:9 và Phiếu bài tập A4 mầm non (5-6 tuổi) lưu thẳng lên Supabase để đồng bộ Realtime sang Web App Online MamNonStudio.
---

# Quy trình Soạn Giáo án & Học liệu MamNonStudio (Supabase Realtime)

## 1. Tiếp nhận ngữ cảnh & Chuẩn mẫu
1. Gọi `get_latest_request` (và `get_tree_overview` nếu cần xác định đúng `themeId`, `weekId`, `dayId`, `lessonId`).
2. **Đọc mẫu chuẩn mặc định** tại [references/MAU_CHUAN_TONG_HOP.md](references/MAU_CHUAN_TONG_HOP.md) trước khi soạn Kế hoạch chủ đề, Kế hoạch tuần hoặc Giáo án chi tiết.
3. Nếu cô có đính kèm tệp mẫu riêng của trường trong `MauCuaTruong`, gọi thêm `read_reference_file` để đối chiếu và bổ sung theo quy định riêng của trường (nhưng vẫn giữ nguyên các quy tắc chống lỗi của Bộ Mẫu Chuẩn).

## 2. Quy chuẩn nội dung bắt buộc (5–6 tuổi)
- **Thông tin động:** Không viết cứng tên trường, lớp, giáo viên hay BGH từ mẫu cũ; mọi tiêu đề/chân trang sử dụng `ClassProfile` (`templateStyle: "mau_2"` mặc định với khối ký duyệt `TM. BAN GIÁM HIỆU`).
- **Sạch chủ đề & đồng bộ 100%:** Bài hát, thơ, truyện, từ khóa chữ cái, đồ dùng toán, góc chơi và hoạt động chiều phải thuộc đúng **chủ đề & nhánh hiện tại**; tiêu đề đề tài/trò chơi khớp nội dung; ngày nghỉ lễ (`isHoliday: true`) không xếp tiết học.
- **Đúng định dạng sư phạm (`lessonFormat`):** Chọn chính xác 1 trong 9 định dạng (`traditional_music`, `traditional_literature`, `traditional_letters`, `traditional_art`, `pe_vdcb`, `math_4step`, `steam_5e`, `edp_5step`, `life_skills`) và triển khai đủ các bước theo bảng quy chuẩn trong `references/MAU_CHUAN_TONG_HOP.md`.
- **Cột 2 bảng tiến trình:** `childActivity` phải ghi rõ câu trả lời và thao tác dự kiến của trẻ (không chép việc của cô sang cột trẻ). Với `traditional_letters`, phải dạy đủ mọi chữ cái nêu trong đề tài. Với `steam_5e` / `edp_5step`, không bỏ trống thành tố nào trong `steamTags`. Với `WeekPlan`, mọi `day.outdoorRefCode` phải khớp mã `ND1–ND5` đã soạn ở đầu tuần và có đủ 5 góc chơi.

## 3. Thực hiện theo chế độ yêu cầu
- **`create_theme`**: Soạn đủ bảng nhánh liên tục, mục tiêu đủ 5 lĩnh vực kèm mã `MT/CS`, chuẩn bị 4 mảng đúng chủ đề → lưu qua `save_theme`.
- **`create_week`**: Soạn Kế hoạch tuần chuẩn Mẫu 2 (Đón trẻ, Thể dục sáng 5 nhóm động tác, Chơi ngoài trời `ND1–ND5`, 5 góc chơi, Ăn/ngủ/VS, lịch 5 ngày Thứ 2–Thứ 6, Thứ 6 có `includeWeekendReview: true`) → lưu qua `save_week`.
- **`create_lesson` / `revise_lesson`**: Soạn giáo án `LessonPlan` schema v2.0 đầy đủ Mục tiêu, Chuẩn bị, Tiến trình 2 cột (hoặc 4 cột khi dự giờ) và Mở rộng → lưu qua `save_lesson`.
- **`create_game`**: Sinh `payload: { config }` đúng schema `LessonConfig` (gồm lời chào cuộc gọi bí mật đúng tên cô/lớp, chữ cái mục tiêu `targetLetters`, 10 câu hỏi nghiêng đầu `questions`) → lưu qua `save_teaching_asset({ assetType: "game", ... })`.
- **`create_slide`**: Sinh `payload: { html }` là 1 tệp HTML5 tự chứa chuẩn tỷ lệ Tivi 16:9 (phông chữ lớn rõ, màu tươi sáng mầm non, điều khiển phím mũi tên & nút Trước/Tiếp, không phụ thuộc ảnh ngoài bị gãy) → lưu qua `save_teaching_asset({ assetType: "slide_html", ... })`.
- **`create_worksheet`**: Sinh `payload: { html }` là phiếu bài tập A4 sạch đẹp có `@page { size: A4 }`, sẵn khung tô màu / nối hình / đếm số để cô bấm In PDF → lưu qua `save_teaching_asset({ assetType: "worksheet", ... })`.

## 4. Hậu kiểm QA & Đồng bộ
1. Luôn truyền kèm `requestId` khi lưu để đánh dấu hoàn tất yêu cầu.
2. Đọc kỹ `qaFlags` trả về từ `save_theme` / `save_week` / `save_lesson`: nếu có lỗi (`error`) hoặc cảnh báo nội dung (sót chủ đề, lệch đối tượng, thiếu chữ cái, trống mục STEAM, sai mã `ND`, việc của cô lọt sang cột trẻ, ký tự chờ `***`...), **sửa sạch và lưu lại ngay** trước khi kết thúc.
3. Gọi `open_mamnon_studio({ notice: "Đã lưu và đồng bộ lên Web App!" })` sau khi dữ liệu đã sạch QA.
