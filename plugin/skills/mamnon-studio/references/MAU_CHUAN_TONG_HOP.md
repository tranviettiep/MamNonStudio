# BỘ MẪU CHUẨN TỔNG HỢP MAMNONSTUDIO (5–6 TUỔI)

Tài liệu này là **khung chuẩn mặc định** dùng cho toàn bộ hệ thống MamNonStudio, được tổng hợp từ ưu điểm của **Mẫu 1** (đủ tầng Chủ đề gắn `MT/CS` & đa dạng phương pháp hiện đại) và **Mẫu 2** (tổ chức Tuần gọn gàng theo mã ngoài trời `ND1–ND5`, Nhật ký ngày có Sĩ số/Vắng/Lý do và khối ký duyệt `TM. BAN GIÁM HIỆU`), đồng thời loại bỏ toàn bộ lỗi sao chép thường gặp.

> Nếu nhà trường có mẫu riêng trong thư mục `MauCuaTruong`, ưu tiên đọc bằng `read_reference_file` và đối chiếu bổ sung trên nền khung chuẩn này.

---

## 0. Nguyên tắc bắt buộc (Zero-Error Rules)

1. **Dữ liệu động từ `ClassProfile`:** Tuyệt đối không viết cứng tên trường, tên lớp, tên giáo viên hay tên BGH của trường khác vào nội dung bài soạn.
2. **Sạch chủ đề 100%:** Toàn bộ bài hát, thơ, truyện, tranh ảnh, từ khóa chữ cái, đồ dùng đếm/tách gộp, hoạt động góc và hoạt động chiều phải bám sát **chủ đề & chủ đề nhánh hiện tại** (không để sót chi tiết chủ đề cũ như Nghề nghiệp, Trường MN, Thực vật, Giao thông, Bản thân, Tết/Hội xuân).
3. **Đồng bộ Tiêu đề ↔ Nội dung:**
   - Tên hoạt động học trong Kế hoạch tuần phải khớp 100% với Giáo án ngày.
   - Tên trò chơi vận động/dân gian ở tiêu đề Chơi ngoài trời phải khớp với trò chơi viết ở phần tiến hành.
   - Bài **Tạo hình vẽ/nặn/xé dán** dùng `traditional_art`; bài **Thiết kế – chế tạo mô hình có bản vẽ** phải đặt tên rõ *"Thiết kế / Chế tạo..."* và dùng `edp_5step`.
   - Bài **Làm quen chữ cái** (`traditional_letters`) phải dạy đủ **tất cả chữ cái** có trong đề tài (giới thiệu, phát âm, phân tích nét, kiểu chữ, so sánh).
4. **Chính xác kiến thức & tác giả:** Kiểm tra đúng phép đếm/thêm bớt/tách gộp trong Toán; ghi đúng tên tác giả tác phẩm (ví dụ: *Đàn gà trong sân* — Nhạc Pháp, lời Việt Ngô Ngọc Thắng; *Gà mẹ đếm con* — Nguyễn Duy Chế; *Ong và bướm* — Nhược Thủy); chỉ ghi tên tác giả khi chắc chắn chính xác.
5. **Lịch học thực tế:** Một tuần học **5 ngày (Thứ hai → Thứ sáu)**; các ngày nghỉ lễ (`isHoliday: true`, ví dụ 01/01 Tết Dương lịch, 30/04, 02/09, Tết Nguyên đán) không xếp hoạt động học.
6. **Sạch định dạng:** Không để trống mục (nhất là mục `E - Kỹ thuật` trong STEAM), không để ký tự chờ (`****`, `= cm`, `năm 202`), không để việc của cô lọt sang cột `Hoạt động của trẻ`, không lẫn lỗi font TCVN3.

---

## 1. Tầng 1 — Kế hoạch Chủ đề (`ThemePlan` → `save_theme`)

Cấu trúc chuẩn kế thừa từ Mẫu 1:

1. **Dự kiến chủ đề (`branches`):**
   - Liệt kê liên tục theo đúng số tuần thực hiện (Tuần 1, Tuần 2... không nhảy cóc số nhánh, không dư tuần).
   - Mỗi nhánh có: `weekNumber`, `branchName`, `startDate`, `endDate`, `notes` (lồng ghép ngày lễ nếu có, ví dụ 20/11, 22/12, 08/03...).
2. **I. Mục tiêu (`goals`) — Bắt buộc đủ 5 lĩnh vực GDMN:**
   - `Phát triển thể chất`
   - `Phát triển nhận thức`
   - `Phát triển ngôn ngữ`
   - `Phát triển tình cảm và kỹ năng xã hội`
   - `Phát triển thẩm mỹ`
   - Mỗi dòng mục tiêu gồm: mã mục tiêu/chỉ số (`mtCode`, ví dụ `MT4`, `MT114 (CS54)`), mô tả `objective`, `content` (nội dung cụ thể), và `educationalActivity` (hoạt động/bài dạy cụ thể khớp chủ đề).
3. **II. Yêu cầu, chuẩn bị (`preparation`):**
   - `inClass`: Tranh ảnh, đồ dùng đồ chơi, học liệu âm nhạc/tạo hình/toán/chữ cái đúng chủ đề.
   - `outOfClass`: Đồ chơi ngoài trời, khu vực quan sát, bảng tuyên truyền đúng chủ đề.
   - `classroomDecoration`: Trang trí mảng chủ đề, góc mở, sản phẩm của trẻ.
   - `parentCoordination`: Phối hợp phụ huynh sưu tầm học liệu tái chế, trò chuyện cùng trẻ ở nhà.

---

## 2. Tầng 2 — Kế hoạch Tuần (`WeekPlan` → `save_week`)

Cấu trúc chuẩn kế thừa từ Mẫu 2 (gọn, dễ tra cứu, chống lặp):

1. **Thông tin tuần:** `themeName`, `branchName`, `weekNumber`, `weekInTheme`, `startDate`–`endDate`, `templateStyle: "mau_2"`.
2. **Đón trẻ, trò chuyện (`greetingAndChat`):** Đón trẻ, rèn kỹ năng lễ phép, trò chuyện bám sát chủ đề nhánh và thời tiết/mùa thực tế theo tháng.
3. **Thể dục sáng (`morningExercise`):**
   - Yêu cầu & Khởi động (các kiểu đi/chạy theo nhạc).
   - Trọng động đủ 5 nhóm động tác: *Hô hấp → Tay – vai → Bụng – lườn → Chân → Bật* (ghi rõ số lần × nhịp).
   - Trò chơi nhẹ & Hồi tĩnh.
4. **Chơi ngoài trời (`outdoorContents` — Mã hóa `ND1`, `ND2`, `ND3`...):**
   - Soạn đầy đủ 3–5 nội dung đầu tuần với mã duy nhất `ND1`, `ND2`, `ND3` (tối đa `ND5`).
   - Mỗi nội dung gồm: `code`, `title` (Quan sát có chủ đích), `appliedDays` (ví dụ `Thứ 2, Thứ 4`), `activeGame` (TCVĐ/TCDG), `freePlay`, `goal`, `preparation`, `steps` (khởi động → quan sát–đàm thoại → trò chơi rõ cách/luật chơi → chơi tự do → kết thúc).
   - **Ràng buộc:** Mọi `day.outdoorRefCode` trong tuần phải khớp chính xác một `code` đã định nghĩa trong `outdoorContents`.
5. **Hoạt động góc (`cornerActivities` — Đủ 5 góc chuẩn):**
   - `Góc phân vai`
   - `Góc xây dựng`
   - `Góc học tập`
   - `Góc nghệ thuật`
   - `Góc thiên nhiên`
   - Mỗi góc có đủ `content`, `goal`, `preparation`, `howToPlay` đồng bộ chủ đề nhánh.
6. **Ăn, ngủ, vệ sinh (`mealSleepHygiene`) & Trả trẻ (`dismissalNote`) & Nhận xét cuối tuần (`weekendReviewTemplate`).**
7. **Lịch 5 ngày (`days`: Thứ 2 → Thứ 6):**
   - Phân bổ hợp lý 5 lĩnh vực trong tuần (ví dụ: T2 Thẩm mỹ, T3 KPKH/KPXH, T4 Thể chất, T5 Toán, T6 Ngôn ngữ — hoặc điều chỉnh theo yêu cầu trường).
   - Thứ 6 đặt `includeWeekendReview: true` (Biểu diễn văn nghệ, nêu gương bé ngoan cuối tuần).

---

## 3. Tầng 3 — Kế hoạch Ngày & Giáo án chi tiết (`LessonPlan` → `save_lesson`)

### 3.1. Bố cục Kế hoạch Ngày (Chuẩn `mau_2`)
- **I. Đón trẻ, chơi, thể dục sáng** (tham chiếu theo tuần hoặc ghi riêng nếu có sự kiện).
- **II. Hoạt động học** (liên kết giáo án chi tiết).
- **III. Chơi ngoài trời** (tham chiếu mã `ND1`, `ND2`... đã soạn ở Kế hoạch tuần).
- **IV. Hoạt động góc** (theo tuần).
- **V. Chơi, hoạt động theo ý thích (Hoạt động chiều)** (ôn bài, vở bài tập, kỹ năng sống; Thứ 6 kèm *Nhận xét tuyên dương cuối tuần*).
- **VI. Nhật ký ngày** (gồm: `Sĩ số Lớp / Vắng / Lý do`, `Tình trạng sức khỏe`, `Trạng thái cảm xúc, thái độ, hành vi`, `Kiến thức, kỹ năng của trẻ`).
- **Cuối tuần / chủ đề:** Khối **Ban giám hiệu ký duyệt** (`TM. BAN GIÁM HIỆU`).

### 3.2. Cấu trúc Giáo án chi tiết (`LessonPlan`)
- **1. Mục tiêu (`objectives`):**
  - `knowledge`: 2–4 ý rõ ràng, đo lường được với trẻ 5–6 tuổi.
  - `skills`: 2–4 kỹ năng cụ thể.
  - `attitude`: 1–3 ý giáo dục thái độ, an toàn, vệ sinh, hợp tác.
  - `steamTags` *(chỉ dùng cho `steam_5e` / `edp_5step`)*: Ghi đủ, cụ thể từng thành tố `S - Khoa học`, `T - Công nghệ`, `E - Kỹ thuật`, `A - Nghệ thuật`, `M - Toán` (không bỏ trống thành tố nào).
- **2. Chuẩn bị (`preparation`):**
  - `teacher`: Đồ dùng, học liệu, nhạc/video, giáo cụ trực quan cụ thể.
  - `children`: Đồ dùng cá nhân/nhóm đủ theo sĩ số lớp.
  - `space`: Môi trường, đội hình, điều kiện an toàn.
- **3. Tiến trình hoạt động (`steps` — Bảng 2 cột `tableMode: "2col"` mặc định, hoặc `4col` khi dự giờ):**
  - Cột **Hoạt động của cô (`teacherActivity`)**: Lời dẫn tự nhiên, câu hỏi gợi mở đóng mở phù hợp 5–6 tuổi, cách tổ chức rõ ràng, biện pháp sửa sai/hỗ trợ.
  - Cột **Hoạt động của trẻ (`childActivity`)**: Viết cụ thể thao tác và **câu trả lời dự kiến** của trẻ (tối thiểu 20+ ký tự/bước), tuyệt đối không chép hành động của cô sang cột này.
- **4. Hoạt động mở rộng & Phối hợp (`extensions`):** Góc chơi, ngoài trời, hoạt động chiều, phối hợp phụ huynh.

### 3.3. Khung bước chuẩn theo 9 định dạng (`lessonFormat`)

| `lessonFormat` | Áp dụng cho | Trình tự các bước (`stageTitle`) bắt buộc |
|---|---|---|
| `traditional_music` | Âm nhạc (Dạy hát / Vận động + Nghe hát + TCÂN) | 1. Ổn định tổ chức, gây hứng thú → 2. Dạy hát / Dạy vận động (hát/VĐ mẫu 2 lần, dạy theo lớp–tổ–nhóm–cá nhân, sửa sai) → 3. Nghe hát (hát mẫu 2 lần, đàm thoại cảm nhận, hưởng ứng) → 4. Trò chơi âm nhạc (cách chơi, luật chơi, tổ chức) → 5. Kết thúc |
| `traditional_literature` | Văn học (Thơ / Truyện) | 1. Ổn định, gây hứng thú → 2. Cô đọc/kể lần 1 (diễn cảm) & lần 2 (tranh/mô hình) → 3. Trích dẫn, đàm thoại, giải thích từ khó & giáo dục → 4. Dạy trẻ đọc thơ (lớp–tổ–nhóm–cá nhân) *hoặc* Trẻ kể chuyện/đóng kịch → 5. Trò chơi củng cố & Kết thúc |
| `traditional_letters` | Làm quen chữ cái (LQCC) | 1. Ổn định, gây hứng thú → 2. Làm quen **từng chữ cái** trong đề tài (từ/tranh chủ đề → phát âm mẫu & luyện đọc → phân tích cấu tạo nét → 3 kiểu chữ in hoa/in thường/viết thường) → 3. So sánh giống & khác nhau giữa các chữ cái vừa học → 4. Trò chơi củng cố (2 trò chơi: tĩnh + động) → 5. Kết thúc |
| `traditional_art` | Tạo hình (Vẽ / Nặn / Cắt xé dán) | 1. Ổn định, gây hứng thú → 2. Quan sát, đàm thoại tranh/vật mẫu & Cô làm mẫu (hoặc gợi mở ý tưởng) → 3. Hỏi ý định & Trẻ thực hiện (hỗ trợ trẻ yếu, khuyến khích sáng tạo) → 4. Trưng bày, nhận xét sản phẩm & Kết thúc |
| `pe_vdcb` | Thể dục VĐCB | 1. Kiểm tra sức khỏe & Khởi động (các kiểu đi/chạy theo nhạc → dàn hàng) → 2. Trọng động — BTPTC (Tay-vai, Bụng-lườn, Chân, Bật; nhấn mạnh động tác bổ trợ 3×8 nhịp) → 3. Trọng động — VĐCB (Giới thiệu; Mẫu lần 1 không giải thích; Mẫu lần 2 phân tích TTCB–Thực hiện–Kết thúc; Trẻ thực hiện thử → 2 hàng → nhóm/thi đua + Quan sát sửa sai; Củng cố) → 4. Trò chơi vận động (cách chơi, luật chơi, an toàn) → 5. Hồi tĩnh & Kết thúc |
| `math_4step` | Toán trải nghiệm 4 bước (Kolb) | 1. Ổn định, gây hứng thú → 2. Trải nghiệm → 3. Quan sát có phản ánh / Phân tích trải nghiệm → 4. Khái quát hóa hình thành biểu tượng toán → 5. Thử nghiệm / Thực hành chủ động (trò chơi) & Kết thúc |
| `steam_5e` | Khám phá khoa học / xã hội theo 5E | 1. E1 — Gắn kết (Engage) → 2. E2 — Khám phá (Explore) → 3. E3 — Giải thích / Chia sẻ (Explain) → 4. E4 — Áp dụng / Mở rộng (Elaborate) → 5. E5 — Đánh giá & Kết thúc (Evaluate) |
| `edp_5step` | Thiết kế & Chế tạo kỹ thuật (EDP) | 1. Hỏi / Xác định vấn đề → 2. Tưởng tượng → 3. Lập kế hoạch / Vẽ bản thiết kế → 4. Chế tạo & Thử nghiệm → 5. Trình bày, Đánh giá, Cải tiến & Kết thúc |
| `life_skills` | Giáo dục kỹ năng sống (KNS) | 1. Ổn định, tạo tình huống mở đầu → 2. Nhận diện hành vi đúng/sai & Khám phá quy tắc → 3. Thực hành xử lý tình huống / Trò chơi củng cố → 4. Kết thúc & Vận dụng hằng ngày |

---

## 4. Quy trình Tự kiểm tra QA sau khi lưu

Sau khi gọi `save_theme`, `save_week`, hoặc `save_lesson`, hệ thống trả về mảng `qaFlags`:
- Nếu có bất kỳ cờ `severity: "error"` hoặc `severity: "warning"` liên quan đến sót chủ đề, thiếu chữ cái, lệch đối tượng, trống mục STEAM, lỗi tham chiếu `ND`, hoặc việc của cô lọt sang cột trẻ → **bắt buộc chỉnh sửa sạch và lưu lại** cho đến khi `qaFlags` đạt chuẩn rồi mới báo hoàn thành cho giáo viên.
