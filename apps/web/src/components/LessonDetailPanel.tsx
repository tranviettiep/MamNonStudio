import React, { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  Download,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  Gamepad2,
  Play,
  Plus,
  Presentation,
  Save,
  Sparkles,
  Upload,
} from "lucide-react";
import {
  auditLessonPlan,
  buildLessonDocxBlob,
  sanitizeVietnameseFileName,
  type AiRequestMode,
  type ClassProfile,
  type LessonPlan,
  type TeachingAsset,
} from "@mamnonstudio/shared";
import { getSignedFileUrl } from "../lib/assets-api";
import { downloadBlob } from "../lib/download";
import { AutoResizeTextarea } from "./AutoResizeTextarea";

interface LessonDetailPanelProps {
  lesson: LessonPlan;
  profile: ClassProfile;
  assets: TeachingAsset[];
  onSave: (lesson: LessonPlan) => Promise<void>;
  onBackToDay?: () => void;
  onRequestAiRevise: (lesson: LessonPlan, instruction: string) => Promise<void>;
  onRequestAiAsset: (lesson: LessonPlan, mode: AiRequestMode) => Promise<void>;
  onUploadFile: (file: File, lessonId: string) => Promise<void>;
  onLaunchGame: (asset: TeachingAsset) => void;
  onLaunchSlide: (asset: TeachingAsset) => void;
  onLaunchWorksheet: (asset: TeachingAsset) => void;
}

export const LessonDetailPanel: React.FC<LessonDetailPanelProps> = ({
  lesson,
  profile,
  assets,
  onSave,
  onBackToDay,
  onRequestAiRevise,
  onRequestAiAsset,
  onUploadFile,
  onLaunchGame,
  onLaunchSlide,
  onLaunchWorksheet,
}) => {
  const [draft, setDraft] = useState<LessonPlan>(lesson);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [reviseOpen, setReviseOpen] = useState(false);
  const [reviseText, setReviseText] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setDraft(lesson);
    setDirty(false);
  }, [lesson]);

  const liveQaFlags = auditLessonPlan(draft);

  const handleSave = async () => {
    setSaving(true);
    try {
      await onSave(draft);
      setDirty(false);
    } finally {
      setSaving(false);
    }
  };

  const handleExport = async () => {
    setExporting(true);
    try {
      const blob = await buildLessonDocxBlob(draft, profile);
      const datePart = draft.date ? `${draft.date}_` : "";
      downloadBlob(blob, `GiaoAn_${datePart}${sanitizeVietnameseFileName(draft.topic)}.docx`);
    } finally {
      setExporting(false);
    }
  };

  const updateStep = (idx: number, patch: Partial<LessonPlan["steps"][number]>) => {
    setDraft((prev) => {
      const steps = [...prev.steps];
      steps[idx] = { ...steps[idx], ...patch, editedByUser: true };
      return { ...prev, steps };
    });
    setDirty(true);
  };

  return (
    <div className="w-full space-y-5">
      {/* Header Giáo án */}
      <div className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs text-slate-500">
            {onBackToDay && (
              <button
                type="button"
                onClick={onBackToDay}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold cursor-pointer"
              >
                <ArrowLeft size={13} />
                Về Kế hoạch ngày
              </button>
            )}
            <span>{draft.themeName}</span>
            {draft.branchName && (
              <>
                <span>•</span>
                <span>{draft.branchName}</span>
              </>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {dirty && (
              <button
                type="button"
                disabled={saving}
                onClick={handleSave}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-xs font-semibold cursor-pointer"
              >
                <Save size={14} />
                {saving ? "Đang lưu..." : "Lưu giáo án"}
              </button>
            )}
            <button
              type="button"
              onClick={() => setReviseOpen((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-violet-50 text-violet-700 hover:bg-violet-100 text-xs font-semibold cursor-pointer"
            >
              <Sparkles size={14} />
              Nâng cấp bằng AI
            </button>
            <button
              type="button"
              disabled={exporting}
              onClick={handleExport}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer"
            >
              <Download size={14} />
              {exporting ? "Đang xuất..." : "Xuất Word (.docx)"}
            </button>
          </div>
        </div>

        <input
          type="text"
          value={draft.topic}
          onChange={(e) => {
            setDraft({ ...draft, topic: e.target.value });
            setDirty(true);
          }}
          className="w-full text-xl font-bold text-slate-900 bg-transparent border-b border-transparent hover:border-slate-200 focus:border-orange-400 outline-none pb-0.5"
        />

        <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
          <input
            type="text"
            value={draft.domain}
            onChange={(e) => {
              setDraft({ ...draft, domain: e.target.value });
              setDirty(true);
            }}
            className="px-2.5 py-1 rounded-lg bg-slate-100 font-semibold text-slate-700 outline-none"
          />
          <select
            value={draft.tableMode}
            onChange={(e) => {
              setDraft({ ...draft, tableMode: e.target.value as "2col" | "4col" });
              setDirty(true);
            }}
            className="px-2.5 py-1 rounded-lg border border-slate-200 bg-white font-medium"
          >
            <option value="2col">Bảng 2 cột (Nộp sổ)</option>
            <option value="4col">Bảng 4 cột (Dự giờ)</option>
          </select>
          <span className="text-slate-400">Thời lượng: {draft.durationMinutes} phút</span>
        </div>

        {reviseOpen && (
          <div className="pt-3 border-t border-slate-100 flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={reviseText}
              onChange={(e) => setReviseText(e.target.value)}
              placeholder="Ví dụ: Bổ sung trò chơi củng cố vui nhộn và câu hỏi gợi mở cho trẻ nhút nhát..."
              className="flex-1 px-3 py-2 text-xs rounded-xl border border-violet-200 focus:border-violet-400 outline-none"
            />
            <button
              type="button"
              onClick={async () => {
                await onRequestAiRevise(
                  draft,
                  reviseText.trim() || "Nâng cấp chi tiết giáo án theo chuẩn 5-6 tuổi",
                );
                setReviseText("");
                setReviseOpen(false);
              }}
              className="px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-xs font-semibold cursor-pointer"
            >
              Gửi sang AI
            </button>
          </div>
        )}
      </div>

      {/* Soát lỗi QA trực tiếp */}
      {liveQaFlags.length > 0 && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900 space-y-1">
          <div className="font-bold flex items-center gap-1.5">
            <AlertTriangle size={14} className="text-amber-600" />
            Soát lỗi tự động ({liveQaFlags.length} mục cần duyệt)
          </div>
          {liveQaFlags.map((flag, i) => (
            <div key={i} className="pl-5">• {flag.message}</div>
          ))}
        </div>
      )}

      {/* Học liệu trình chiếu gắn với bài dạy (Trò chơi / Slide 16:9 / Bài tập / File tải lên) */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs font-bold text-slate-800">
            Học liệu trình chiếu & bài tập của tiết học ({assets.length})
          </div>
          <div className="flex flex-wrap items-center gap-1.5 text-[11.5px]">
            <button
              type="button"
              onClick={() => void onRequestAiAsset(draft, "create_game")}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 font-semibold cursor-pointer"
            >
              <Gamepad2 size={13} />
              Sinh Trò chơi
            </button>
            <button
              type="button"
              onClick={() => void onRequestAiAsset(draft, "create_slide")}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-orange-50 text-orange-700 hover:bg-orange-100 font-semibold cursor-pointer"
            >
              <Presentation size={13} />
              Sinh Slide 16:9
            </button>
            <button
              type="button"
              onClick={() => void onRequestAiAsset(draft, "create_worksheet")}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-sky-50 text-sky-700 hover:bg-sky-100 font-semibold cursor-pointer"
            >
              <FileSpreadsheet size={13} />
              Sinh Phiếu BT
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 hover:bg-slate-200 font-semibold cursor-pointer"
            >
              <Upload size={13} />
              Đính kèm tệp
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".pptx,.ppt,.pdf,.docx,image/*"
              onChange={async (e) => {
                const f = e.target.files?.[0];
                if (f) await onUploadFile(f, draft.id);
                e.target.value = "";
              }}
              className="hidden"
            />
          </div>
        </div>

        {assets.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {assets.map((asset) => (
              <button
                key={asset.id}
                type="button"
                onClick={async () => {
                  if (asset.assetType === "game") onLaunchGame(asset);
                  else if (asset.assetType === "slide_html") onLaunchSlide(asset);
                  else if (asset.assetType === "worksheet") onLaunchWorksheet(asset);
                  else if (asset.storagePath) {
                    const url = await getSignedFileUrl(asset.storagePath);
                    window.open(url, "_blank", "noopener,noreferrer");
                  }
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 hover:border-orange-300 hover:bg-orange-50/40 text-xs font-semibold text-slate-700 cursor-pointer"
              >
                {asset.assetType === "game" && <Play size={13} className="text-emerald-600" />}
                {asset.assetType === "slide_html" && <Presentation size={13} className="text-orange-500" />}
                {asset.assetType === "worksheet" && <FileSpreadsheet size={13} className="text-sky-600" />}
                {asset.assetType === "uploaded_file" && <ExternalLink size={13} className="text-violet-600" />}
                <span>{asset.title}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* I. Mục tiêu & II. Chuẩn bị (Gọn 2 cột) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
        <div className="bg-white rounded-2xl border border-slate-200/80 p-4 space-y-2.5">
          <div className="font-bold text-slate-800">I. Mục tiêu</div>
          {(
            [
              ["knowledge", "1. Kiến thức"],
              ["skills", "2. Kỹ năng"],
              ["attitude", "3. Thái độ"],
            ] as const
          ).map(([key, label]) => (
            <div key={key}>
              <label className="block font-semibold text-slate-500 mb-1">{label}</label>
              <AutoResizeTextarea
                rows={2}
                value={draft.objectives[key].join("\n")}
                onChange={(e) => {
                  setDraft({
                    ...draft,
                    objectives: {
                      ...draft.objectives,
                      [key]: e.target.value.split("\n"),
                      editedByUser: true,
                    },
                  });
                  setDirty(true);
                }}
                className="w-full p-2.5 rounded-xl border border-slate-200 outline-none focus:border-orange-400"
              />
            </div>
          ))}
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 p-4 space-y-2.5">
          <div className="font-bold text-slate-800">II. Chuẩn bị</div>
          <div>
            <label className="block font-semibold text-slate-500 mb-1">Đồ dùng của cô</label>
            <AutoResizeTextarea
              rows={2}
              value={draft.preparation.teacher.join("\n")}
              onChange={(e) => {
                setDraft({
                  ...draft,
                  preparation: {
                    ...draft.preparation,
                    teacher: e.target.value.split("\n"),
                    editedByUser: true,
                  },
                });
                setDirty(true);
              }}
              className="w-full p-2.5 rounded-xl border border-slate-200 outline-none focus:border-orange-400"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-500 mb-1">Đồ dùng của trẻ</label>
            <AutoResizeTextarea
              rows={2}
              value={draft.preparation.children.join("\n")}
              onChange={(e) => {
                setDraft({
                  ...draft,
                  preparation: {
                    ...draft.preparation,
                    children: e.target.value.split("\n"),
                    editedByUser: true,
                  },
                });
                setDirty(true);
              }}
              className="w-full p-2.5 rounded-xl border border-slate-200 outline-none focus:border-orange-400"
            />
          </div>
        </div>
      </div>

      {/* III. Tiến trình hoạt động */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-800">III. Cách tiến hành</h3>
          <button
            type="button"
            onClick={() => {
              setDraft({
                ...draft,
                steps: [
                  ...draft.steps,
                  {
                    id: `step_${Date.now()}`,
                    stageTitle: `Hoạt động ${draft.steps.length + 1}`,
                    duration: "5 phút",
                    teacherActivity: "",
                    childActivity: "",
                  },
                ],
              });
              setDirty(true);
            }}
            className="inline-flex items-center gap-1 text-xs font-semibold text-orange-600 hover:text-orange-700 cursor-pointer"
          >
            <Plus size={14} />
            Thêm hoạt động
          </button>
        </div>

        <div className="space-y-3">
          {draft.steps.map((step, idx) => (
            <div key={step.id || idx} className="rounded-xl border border-slate-200/80 p-3.5 bg-slate-50/50 space-y-2.5 text-xs">
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={step.stageTitle}
                  onChange={(e) => updateStep(idx, { stageTitle: e.target.value })}
                  className="flex-1 px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 font-bold text-slate-800"
                />
                <input
                  type="text"
                  value={step.duration || ""}
                  placeholder="Thời gian"
                  onChange={(e) => updateStep(idx, { duration: e.target.value })}
                  className="w-28 px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 text-center"
                />
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                <div>
                  <label className="block font-semibold text-slate-500 mb-1">Hoạt động của cô</label>
                  <AutoResizeTextarea
                    rows={3}
                    value={step.teacherActivity}
                    onChange={(e) => updateStep(idx, { teacherActivity: e.target.value })}
                    className="w-full p-2.5 rounded-xl bg-white border border-slate-200 outline-none focus:border-orange-400"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-500 mb-1">Hoạt động của trẻ</label>
                  <AutoResizeTextarea
                    rows={3}
                    value={step.childActivity}
                    onChange={(e) => updateStep(idx, { childActivity: e.target.value })}
                    className="w-full p-2.5 rounded-xl bg-white border border-slate-200 outline-none focus:border-orange-400"
                  />
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
