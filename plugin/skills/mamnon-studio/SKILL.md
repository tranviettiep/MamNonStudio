---
name: mamnon-studio
description: Soạn và nâng cấp Kế hoạch chủ đề, Kế hoạch tuần, Kế hoạch ngày, Giáo án chi tiết, Trò chơi 12 chặng, Slide HTML 16:9 và Phiếu bài tập A4 mầm non (5-6 tuổi) lưu thẳng lên Supabase để đồng bộ Realtime sang Web App Online MamNonStudio.
---

# Quy trình Soạn Giáo án & Học liệu MamNonStudio (Supabase Realtime)

1. Gọi `get_latest_request` (và `get_tree_overview` nếu cần xác định đúng `themeId`, `weekId`, `dayId`, `lessonId`).
2. Nếu cô có đính kèm tài liệu mẫu của trường, gọi `read_reference_file`.
3. Thực hiện đúng theo chế độ yêu cầu:
   - **`create_lesson` / `revise_lesson` / `create_week` / `create_theme`**: Soạn chuẩn Chương trình GDMN Việt Nam (5-6 tuổi), không để sót từ khóa chủ đề cũ, lưu qua `save_lesson`, `save_week`, hoặc `save_theme`.
   - **`create_game`**: Sinh `payload: { config }` đúng schema `LessonConfig` (gồm lời chào cuộc gọi bí mật đúng tên cô/lớp, chữ cái mục tiêu `targetLetters`, 10 câu hỏi nghiêng đầu `questions`), lưu qua `save_teaching_asset({ assetType: "game", ... })`.
   - **`create_slide`**: Sinh `payload: { html }` là 1 tệp HTML5 tự chứa chuẩn tỷ lệ Tivi 16:9 (phông chữ lớn rõ, màu tươi sáng mầm non, điều khiển phím mũi tên & nút Trước/Tiếp, không phụ thuộc ảnh ngoài bị gãy), lưu qua `save_teaching_asset({ assetType: "slide_html", ... })`.
   - **`create_worksheet`**: Sinh `payload: { html }` là phiếu bài tập A4 sạch đẹp có `@page { size: A4 }`, sẵn khung tô màu / nối hình / đếm số để cô bấm In PDF, lưu qua `save_teaching_asset({ assetType: "worksheet", ... })`.
4. Luôn truyền kèm `requestId` khi lưu để đánh dấu hoàn tất, sau đó gọi `open_mamnon_studio({ notice: "Đã lưu và đồng bộ lên Web App!" })`.
