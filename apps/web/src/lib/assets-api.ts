import { sanitizeVietnameseFileName, type TeachingAsset, type TeachingAssetType } from "@mamnonstudio/shared";
import { supabase } from "./supabase";

const STORAGE_BUCKET = "teaching-files";

function mapAsset(row: Record<string, unknown>): TeachingAsset {
  return {
    id: String(row.id),
    lessonId: row.lesson_id ? String(row.lesson_id) : null,
    dayPlanId: row.day_plan_id ? String(row.day_plan_id) : null,
    assetType: String(row.asset_type) as TeachingAssetType,
    title: String(row.title ?? ""),
    payload: (row.payload as Record<string, unknown>) ?? {},
    storagePath: row.storage_path ? String(row.storage_path) : null,
    mimeType: row.mime_type ? String(row.mime_type) : null,
    fileSizeBytes: row.file_size_bytes !== null && row.file_size_bytes !== undefined
      ? Number(row.file_size_bytes)
      : null,
    createdAt: row.created_at ? String(row.created_at) : undefined,
    updatedAt: row.updated_at ? String(row.updated_at) : undefined,
  };
}

export async function loadTeachingAssets(userId: string): Promise<TeachingAsset[]> {
  const { data, error } = await supabase
    .from("teaching_assets")
    .select("*")
    .eq("user_id", userId)
    .order("updated_at", { ascending: false });
  if (error) throw error;
  return ((data ?? []) as Record<string, unknown>[]).map(mapAsset);
}

export async function createTeachingAsset(params: {
  userId: string;
  assetType: TeachingAssetType;
  title: string;
  lessonId?: string | null;
  dayPlanId?: string | null;
  payload: Record<string, unknown>;
}): Promise<TeachingAsset> {
  const { data, error } = await supabase
    .from("teaching_assets")
    .insert({
      user_id: params.userId,
      lesson_id: params.lessonId ?? null,
      day_plan_id: params.dayPlanId ?? null,
      asset_type: params.assetType,
      title: params.title,
      payload: params.payload,
    })
    .select("*")
    .single();
  if (error) throw error;
  return mapAsset(data as Record<string, unknown>);
}

export async function updateTeachingAsset(
  userId: string,
  assetId: string,
  patch: { title?: string; payload?: Record<string, unknown> },
): Promise<TeachingAsset> {
  const { data, error } = await supabase
    .from("teaching_assets")
    .update({
      ...(patch.title !== undefined ? { title: patch.title } : {}),
      ...(patch.payload !== undefined ? { payload: patch.payload } : {}),
    })
    .eq("id", assetId)
    .eq("user_id", userId)
    .select("*")
    .single();
  if (error) throw error;
  return mapAsset(data as Record<string, unknown>);
}

/**
 * Tự động nén ảnh lớn (JPEG/PNG) trên trình duyệt để tiết kiệm dung lượng Storage Free.
 */
async function maybeCompressImage(file: File): Promise<File> {
  if (!file.type.startsWith("image/") || file.size < 450 * 1024) {
    return file;
  }
  try {
    const bitmap = await createImageBitmap(file);
    const maxDim = 1600;
    const scale = Math.min(1, maxDim / Math.max(bitmap.width, bitmap.height));
    const width = Math.round(bitmap.width * scale);
    const height = Math.round(bitmap.height * scale);

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return file;
    ctx.drawImage(bitmap, 0, 0, width, height);

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/webp", 0.82),
    );
    if (!blob || blob.size >= file.size) return file;
    const baseName = file.name.replace(/\.[^.]+$/, "");
    return new File([blob], `${baseName}.webp`, { type: "image/webp" });
  } catch {
    return file;
  }
}

export async function uploadTeachingFile(params: {
  userId: string;
  file: File;
  title?: string;
  lessonId?: string | null;
  dayPlanId?: string | null;
}): Promise<TeachingAsset> {
  if (params.file.size > 15 * 1024 * 1024) {
    throw new Error("Tệp vượt quá giới hạn 15 MB. Cô vui lòng nén nhỏ tệp trước khi tải lên.");
  }

  const prepared = await maybeCompressImage(params.file);
  const extMatch = prepared.name.match(/(\.[a-zA-Z0-9]+)$/);
  const ext = extMatch ? extMatch[1].toLowerCase() : "";
  const baseName = sanitizeVietnameseFileName(prepared.name.replace(/\.[^.]+$/, ""));
  const storagePath = `${params.userId}/${Date.now()}_${baseName}${ext}`;

  const { error: uploadErr } = await supabase.storage
    .from(STORAGE_BUCKET)
    .upload(storagePath, prepared, {
      contentType: prepared.type || "application/octet-stream",
      upsert: true,
    });
  if (uploadErr) throw uploadErr;

  const { data, error } = await supabase
    .from("teaching_assets")
    .insert({
      user_id: params.userId,
      lesson_id: params.lessonId ?? null,
      day_plan_id: params.dayPlanId ?? null,
      asset_type: "uploaded_file",
      title: params.title?.trim() || params.file.name,
      storage_path: storagePath,
      mime_type: prepared.type || "application/octet-stream",
      file_size_bytes: prepared.size,
      payload: { originalFileName: params.file.name },
    })
    .select("*")
    .single();

  if (error) {
    await supabase.storage.from(STORAGE_BUCKET).remove([storagePath]);
    throw error;
  }
  return mapAsset(data as Record<string, unknown>);
}

export async function getSignedFileUrl(storagePath: string): Promise<string> {
  const { data, error } = await supabase.storage
    .from(STORAGE_BUCKET)
    .createSignedUrl(storagePath, 3600);
  if (error || !data?.signedUrl) {
    throw error || new Error("Không tạo được đường dẫn tải tệp an toàn.");
  }
  return data.signedUrl;
}

export async function deleteTeachingAsset(userId: string, asset: TeachingAsset): Promise<void> {
  if (asset.storagePath) {
    await supabase.storage.from(STORAGE_BUCKET).remove([asset.storagePath]);
  }
  const { error } = await supabase
    .from("teaching_assets")
    .delete()
    .eq("id", asset.id)
    .eq("user_id", userId);
  if (error) throw error;
}

export function buildDefaultSlideHtml(title: string, subtitle = "Hoạt động học mầm non 5–6 tuổi"): string {
  const safeTitle = title.replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const safeSub = subtitle.replace(/</g, "&lt;").replace(/>/g, "&gt;");
  return `<!doctype html>
<html lang="vi">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>${safeTitle}</title>
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { font-family: "Be Vietnam Pro", system-ui, sans-serif; background: #0f172a; color: #1e293b; overflow: hidden; }
  .deck { width: 100vw; height: 100vh; position: relative; }
  .slide {
    position: absolute; inset: 0; display: none; flex-direction: column;
    justify-content: center; align-items: center; padding: 6vw; text-align: center;
    background: linear-gradient(135deg, #fff7ed 0%, #ffffff 55%, #e0f2fe 100%);
  }
  .slide.active { display: flex; }
  .badge { background: #f97316; color: #fff; padding: 10px 22px; border-radius: 999px; font-weight: 700; font-size: 1.4vw; margin-bottom: 2.5vh; }
  h1 { font-size: 4.8vw; color: #0f172a; line-height: 1.2; margin-bottom: 2vh; }
  h2 { font-size: 3.4vw; color: #ea580c; margin-bottom: 2.5vh; }
  p, li { font-size: 2.1vw; color: #334155; line-height: 1.6; max-width: 78vw; }
  ul { text-align: left; list-style: none; display: grid; gap: 1.8vh; }
  li::before { content: "★ "; color: #f97316; font-weight: bold; }
  .nav {
    position: fixed; bottom: 24px; right: 28px; display: flex; gap: 10px; align-items: center;
    background: rgba(15, 23, 42, 0.78); color: #fff; padding: 8px 14px; border-radius: 999px; font-size: 14px;
  }
  .nav button { background: #f97316; border: 0; color: #fff; font-weight: 700; padding: 6px 14px; border-radius: 999px; cursor: pointer; }
</style>
</head>
<body>
  <div class="deck">
    <section class="slide active">
      <div class="badge">Bài giảng Mầm non 16:9</div>
      <h1>${safeTitle}</h1>
      <p>${safeSub}</p>
    </section>
    <section class="slide">
      <h2>1. Ổn định & Gây hứng thú</h2>
      <ul>
        <li>Cả lớp cùng hát, vận động nhẹ và trò chuyện mở đầu theo chủ đề.</li>
        <li>Cô đặt câu hỏi gợi mở kích thích trẻ quan sát và dự đoán.</li>
      </ul>
    </section>
    <section class="slide">
      <h2>2. Hoạt động trải nghiệm chính</h2>
      <ul>
        <li>Trẻ quan sát trực quan, thực hành theo nhóm nhỏ và chia sẻ kết quả.</li>
        <li>Cô động viên trẻ nhút nhát và mở rộng thử thách cho trẻ khá nhanh.</li>
      </ul>
    </section>
    <section class="slide">
      <h2>3. Trò chơi củng cố & Kết thúc</h2>
      <p>Khen ngợi sự cố gắng của cả lớp và chuyển tiếp sang hoạt động vui chơi!</p>
    </section>
  </div>
  <div class="nav">
    <button onclick="go(-1)">◀ Trước</button>
    <span id="counter">1 / 4</span>
    <button onclick="go(1)">Tiếp ▶</button>
  </div>
  <script>
    const slides = [...document.querySelectorAll('.slide')];
    let idx = 0;
    function render() {
      slides.forEach((s, i) => s.classList.toggle('active', i === idx));
      document.getElementById('counter').textContent = (idx + 1) + ' / ' + slides.length;
    }
    function go(d) { idx = Math.max(0, Math.min(slides.length - 1, idx + d)); render(); }
    window.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight' || e.key === ' ') go(1);
      if (e.key === 'ArrowLeft') go(-1);
    });
  </script>
</body>
</html>`;
}

export function buildDefaultWorksheetHtml(title: string, className = "Lớp 5-6 tuổi"): string {
  const safeTitle = title.replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const safeClass = className.replace(/</g, "&lt;").replace(/>/g, "&gt;");
  return `<!doctype html>
<html lang="vi">
<head>
<meta charset="utf-8" />
<title>Phiếu bài tập — ${safeTitle}</title>
<style>
  @page { size: A4 portrait; margin: 15mm; }
  body { font-family: "Be Vietnam Pro", system-ui, sans-serif; color: #1e293b; max-width: 760px; margin: 0 auto; padding: 20px; }
  .header { display: flex; justify-content: space-between; border-bottom: 2px solid #f97316; padding-bottom: 10px; margin-bottom: 18px; font-size: 13px; }
  h1 { text-align: center; font-size: 22px; color: #c2410c; margin-bottom: 18px; }
  .box { border: 2px dashed #cbd5e1; border-radius: 16px; padding: 16px; margin-bottom: 16px; }
  .box h2 { font-size: 15px; color: #0f172a; margin-bottom: 10px; }
  .draw-area { height: 150px; border-radius: 12px; background: #f8fafc; border: 1px solid #e2e8f0; }
  .footer { margin-top: 20px; text-align: right; font-size: 13px; color: #64748b; }
</style>
</head>
<body>
  <div class="header">
    <div><strong>Họ và tên bé:</strong> ................................................</div>
    <div><strong>${safeClass}</strong></div>
  </div>
  <h1>PHIẾU BÀI TẬP: ${safeTitle.toUpperCase()}</h1>
  <div class="box">
    <h2>Bài 1: Bé hãy khoanh tròn hoặc tô màu hình đúng theo yêu cầu của cô</h2>
    <div class="draw-area"></div>
  </div>
  <div class="box">
    <h2>Bài 2: Bé hãy vẽ hoặc nối cặp tương ứng</h2>
    <div class="draw-area"></div>
  </div>
  <div class="footer">Nhận xét của cô: ...........................................................................</div>
</body>
</html>`;
}
