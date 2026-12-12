import React, { useMemo, useRef, useState } from "react";
import {
  Download,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  Gamepad2,
  Loader2,
  Play,
  Presentation,
  Trash2,
  Upload,
} from "lucide-react";
import type { ClassProfile, LessonPlan, TeachingAsset, TeachingAssetType } from "@mamnonstudio/shared";
import {
  DEFAULT_LESSONS,
  exportStandaloneGameHtml,
  syncGreetingWithClassInfo,
  type LessonConfig,
} from "@mamnonstudio/game-engine/presets";
import {
  buildDefaultSlideHtml,
  buildDefaultWorksheetHtml,
  getSignedFileUrl,
} from "../lib/assets-api";

interface TeachingAssetsHubProps {
  profile: ClassProfile;
  assets: TeachingAsset[];
  lessons: LessonPlan[];
  filter?: "all" | TeachingAssetType;
  onFilterChange?: (next: "all" | TeachingAssetType) => void;
  showInlineFilter?: boolean;
  onCreateAsset: (params: {
    assetType: TeachingAssetType;
    title: string;
    lessonId?: string | null;
    payload: Record<string, unknown>;
  }) => Promise<TeachingAsset>;
  onUploadFile: (file: File, lessonId?: string | null) => Promise<void>;
  onDeleteAsset: (asset: TeachingAsset) => Promise<void>;
  onLaunchGame: (asset: TeachingAsset) => void;
  onLaunchSlide: (asset: TeachingAsset) => void;
  onLaunchWorksheet: (asset: TeachingAsset) => void;
}

export const TeachingAssetsHub: React.FC<TeachingAssetsHubProps> = ({
  profile,
  assets,
  lessons,
  filter: controlledFilter,
  onFilterChange,
  showInlineFilter = false,
  onCreateAsset,
  onUploadFile,
  onDeleteAsset,
  onLaunchGame,
  onLaunchSlide,
  onLaunchWorksheet,
}) => {
  const [localFilter, setLocalFilter] = useState<"all" | TeachingAssetType>("all");
  const filter = controlledFilter ?? localFilter;
  const setFilter = (next: "all" | TeachingAssetType) => {
    setLocalFilter(next);
    onFilterChange?.(next);
  };
  const [busy, setBusy] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const lessonsById = useMemo(() => new Map(lessons.map((l) => [l.id, l])), [lessons]);

  const filtered = useMemo(
    () => (filter === "all" ? assets : assets.filter((a) => a.assetType === filter)),
    [assets, filter],
  );

  const handleQuickCreateGame = async () => {
    setBusy(true);
    try {
      const preset = structuredClone(DEFAULT_LESSONS[0]);
      const config: LessonConfig = {
        ...preset,
        id: `game_${Date.now()}`,
        schoolName: profile.schoolName,
        className: profile.className,
        teacherNames: profile.teacherName || "Cô giáo",
        secretCallGreeting: syncGreetingWithClassInfo(
          preset.secretCallGreeting,
          profile.teacherName || "Cô giáo",
          profile.className,
        ),
      };
      const created = await onCreateAsset({
        assetType: "game",
        title: `Trò chơi 12 chặng: ${config.title}`,
        payload: { config },
      });
      onLaunchGame(created);
    } finally {
      setBusy(false);
    }
  };

  const handleQuickCreateSlide = async () => {
    const title = window.prompt("Nhập tên Slide bài giảng 16:9:", "Khám phá thế giới quanh bé");
    if (!title?.trim()) return;
    setBusy(true);
    try {
      const created = await onCreateAsset({
        assetType: "slide_html",
        title: title.trim(),
        payload: { html: buildDefaultSlideHtml(title.trim(), `${profile.className} • ${profile.schoolName}`) },
      });
      onLaunchSlide(created);
    } finally {
      setBusy(false);
    }
  };

  const handleQuickCreateWorksheet = async () => {
    const title = window.prompt("Nhập tên Phiếu bài tập A4:", "Bé tập đếm và tô màu");
    if (!title?.trim()) return;
    setBusy(true);
    try {
      const created = await onCreateAsset({
        assetType: "worksheet",
        title: title.trim(),
        payload: { html: buildDefaultWorksheetHtml(title.trim(), profile.className) },
      });
      onLaunchWorksheet(created);
    } finally {
      setBusy(false);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    try {
      await onUploadFile(file, null);
    } finally {
      setBusy(false);
      e.target.value = "";
    }
  };

  const handleOpenUploadedFile = async (asset: TeachingAsset) => {
    if (!asset.storagePath) return;
    const url = await getSignedFileUrl(asset.storagePath);
    window.open(url, "_blank", "noopener,noreferrer");
  };

  const typeMeta = (t: TeachingAssetType) => {
    switch (t) {
      case "game":
        return { label: "Trò chơi 12 chặng", icon: Gamepad2, cls: "bg-emerald-100 text-emerald-700" };
      case "slide_html":
        return { label: "Slide 16:9", icon: Presentation, cls: "bg-orange-100 text-orange-700" };
      case "worksheet":
        return { label: "Phiếu bài tập A4", icon: FileSpreadsheet, cls: "bg-sky-100 text-sky-700" };
      default:
        return { label: "Tệp tải lên", icon: FileText, cls: "bg-violet-100 text-violet-700" };
    }
  };

  return (
    <div className="w-full p-4 sm:p-6 space-y-5">
      {/* Thanh hành động tạo mới gọn */}
      <div className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-xs flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900">Kho Trò chơi, Slide 16:9 & Bài tập</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Chiếu trực tiếp trên Tivi lớp học, tải bản Offline dự phòng khi Wi-Fi yếu, hoặc đính kèm thẳng vào từng Giáo án.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleQuickCreateGame()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold cursor-pointer"
          >
            <Gamepad2 size={14} />
            + Trò chơi 12 chặng
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleQuickCreateSlide()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-orange-500 hover:bg-orange-600 text-white font-semibold cursor-pointer"
          >
            <Presentation size={14} />
            + Slide 16:9
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleQuickCreateWorksheet()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-semibold cursor-pointer"
          >
            <FileSpreadsheet size={14} />
            + Phiếu bài tập A4
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 font-semibold cursor-pointer"
          >
            {busy ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />}
            Tải lên .pptx / .pdf / ảnh
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".pptx,.ppt,.pdf,.docx,image/*"
            onChange={(e) => void handleFileChange(e)}
            className="hidden"
          />
        </div>
      </div>

      {/* Bộ lọc loại học liệu: hiện trên di động hoặc khi Sidebar đang thu gọn */}
      <div className={`${showInlineFilter ? "flex" : "flex lg:hidden"} flex-wrap gap-1.5 text-xs`}>
        {(
          [
            ["all", `Tất cả (${assets.length})`],
            ["game", `Trò chơi (${assets.filter((a) => a.assetType === "game").length})`],
            ["slide_html", `Slide 16:9 (${assets.filter((a) => a.assetType === "slide_html").length})`],
            ["worksheet", `Phiếu bài tập (${assets.filter((a) => a.assetType === "worksheet").length})`],
            ["uploaded_file", `Tệp tải lên (${assets.filter((a) => a.assetType === "uploaded_file").length})`],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setFilter(id)}
            className={`px-3 py-1.5 rounded-xl font-semibold transition cursor-pointer ${
              filter === id
                ? "bg-slate-900 text-white"
                : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-50"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Lưới thẻ học liệu giãn đều theo chiều rộng màn hình */}
      {filtered.length === 0 ? (
        <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-10 text-center text-xs text-slate-400">
          Chưa có học liệu nào trong mục này. Cô bấm nút tạo nhanh ở phía trên hoặc nhờ AI sinh trực tiếp từ Giáo án nhé!
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 gap-3.5">
          {filtered.map((asset) => {
            const meta = typeMeta(asset.assetType);
            const Icon = meta.icon;
            const linkedLesson = asset.lessonId ? lessonsById.get(asset.lessonId) : undefined;
            const gameConfig = asset.assetType === "game" ? (asset.payload.config as LessonConfig | undefined) : undefined;

            return (
              <div
                key={asset.id}
                className="bg-white rounded-2xl border border-slate-200/90 p-4 flex flex-col justify-between gap-3 hover:shadow-sm transition"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] font-bold ${meta.cls}`}>
                      <Icon size={12} />
                      {meta.label}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        if (window.confirm(`Xóa học liệu "${asset.title}"?`)) {
                          void onDeleteAsset(asset);
                        }
                      }}
                      className="p-1 text-slate-300 hover:text-red-500 cursor-pointer"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>

                  <div className="text-sm font-bold text-slate-800 line-clamp-2">{asset.title}</div>

                  {linkedLesson && (
                    <div className="text-[11px] text-slate-500 truncate">
                      Gắn bài: <strong>{linkedLesson.topic}</strong>
                    </div>
                  )}
                  {asset.fileSizeBytes && (
                    <div className="text-[11px] text-slate-400">
                      Dung lượng: {(asset.fileSizeBytes / 1024).toFixed(0)} KB
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-2 pt-2 border-t border-slate-100 text-xs">
                  {asset.assetType === "game" && (
                    <>
                      <button
                        type="button"
                        onClick={() => onLaunchGame(asset)}
                        className="flex-1 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Play size={13} />
                        Chơi ngay (Tivi)
                      </button>
                      {gameConfig && (
                        <button
                          type="button"
                          onClick={() => exportStandaloneGameHtml(gameConfig)}
                          title="Tải bản HTML chạy Offline không cần mạng"
                          className="p-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-600 cursor-pointer"
                        >
                          <Download size={14} />
                        </button>
                      )}
                    </>
                  )}

                  {asset.assetType === "slide_html" && (
                    <button
                      type="button"
                      onClick={() => onLaunchSlide(asset)}
                      className="flex-1 py-2 rounded-xl bg-orange-500 hover:bg-orange-600 text-white font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Presentation size={13} />
                      Trình chiếu 16:9
                    </button>
                  )}

                  {asset.assetType === "worksheet" && (
                    <button
                      type="button"
                      onClick={() => onLaunchWorksheet(asset)}
                      className="flex-1 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <FileSpreadsheet size={13} />
                      Xem & In A4
                    </button>
                  )}

                  {asset.assetType === "uploaded_file" && (
                    <button
                      type="button"
                      onClick={() => void handleOpenUploadedFile(asset)}
                      className="flex-1 py-2 rounded-xl bg-violet-600 hover:bg-violet-700 text-white font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <ExternalLink size={13} />
                      Mở / Tải tệp
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
