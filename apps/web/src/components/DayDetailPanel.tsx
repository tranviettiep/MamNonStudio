import React, { useEffect, useState } from "react";
import {
  BookOpen,
  CalendarDays,
  Download,
  FilePlus2,
  Save,
  Sparkles,
} from "lucide-react";
import {
  buildDayDocxBlob,
  dayOfWeekLabel,
  formatVietnameseDate,
  sanitizeVietnameseFileName,
  type AiRequestMode,
  type ClassProfile,
  type DayPlan,
  type LessonPlan,
  type TeachingAsset,
  type WeekPlan,
} from "@mamnonstudio/shared";
import { downloadBlob } from "../lib/download";
import { AutoResizeTextarea } from "./AutoResizeTextarea";
import { LessonDetailPanel } from "./LessonDetailPanel";

interface DayDetailPanelProps {
  week: WeekPlan;
  day: DayPlan;
  linkedLesson: LessonPlan | null;
  lessonAssets: TeachingAsset[];
  profile: ClassProfile;
  onSaveDay: (day: DayPlan) => Promise<void>;
  onCreateLesson: (week: WeekPlan, day: DayPlan) => Promise<void>;
  onRequestAiLesson: (week: WeekPlan, day: DayPlan) => Promise<void>;
  onSaveLesson: (lesson: LessonPlan) => Promise<void>;
  onRequestAiRevise: (lesson: LessonPlan) => void | Promise<void>;
  onRequestAiAsset: (lesson: LessonPlan, mode: AiRequestMode) => void | Promise<void>;
  onUploadFile: (file: File, lessonId: string) => Promise<void>;
  onLaunchGame: (asset: TeachingAsset) => void;
  onLaunchSlide: (asset: TeachingAsset) => void;
  onLaunchWorksheet: (asset: TeachingAsset) => void;
}

export const DayDetailPanel: React.FC<DayDetailPanelProps> = ({
  week,
  day,
  linkedLesson,
  lessonAssets,
  profile,
  onSaveDay,
  onCreateLesson,
  onRequestAiLesson,
  onSaveLesson,
  onRequestAiRevise,
  onRequestAiAsset,
  onUploadFile,
  onLaunchGame,
  onLaunchSlide,
  onLaunchWorksheet,
}) => {
  const [draft, setDraft] = useState<DayPlan>(day);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [creatingLesson, setCreatingLesson] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [activeTab, setActiveTab] = useState<"lesson" | "daily">(
    day.isHoliday ? "daily" : "lesson",
  );

  useEffect(() => {
    setDraft(day);
    setDirty(false);
  }, [day]);

  useEffect(() => {
    setActiveTab(day.isHoliday ? "daily" : "lesson");
  }, [day.id, day.isHoliday]);

  const handleSave = async () => {
    setSaving(true);
    try {
      await onSaveDay(draft);
      setDirty(false);
    } finally {
      setSaving(false);
    }
  };

  const handleExport = async () => {
    setExporting(true);
    try {
      const blob = await buildDayDocxBlob(draft, week, linkedLesson, profile);
      const safeName = sanitizeVietnameseFileName(week.branchName || week.themeName);
      downloadBlob(blob, `KeHoachNgay_${draft.date || `Thu${draft.dayOfWeek}`}_${safeName}.docx`);
    } finally {
      setExporting(false);
    }
  };

  const handleCreateLesson = async () => {
    setCreatingLesson(true);
    try {
      if (dirty) {
        await onSaveDay(draft);
        setDirty(false);
      }
      await onCreateLesson(week, draft);
      setActiveTab("lesson");
    } finally {
      setCreatingLesson(false);
    }
  };

  return (
    <div className="w-full space-y-4">
      {/* Header chung của Ngày + 2 Tab chuyển nhanh */}
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs overflow-hidden">
        <div className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3.5 sm:gap-4">
          <div className="min-w-0">
            <div className="text-xs text-slate-500 flex flex-wrap items-center gap-x-2 gap-y-0.5 mb-1">
              <span className="font-bold text-orange-600">Tuần {week.weekNumber}</span>
              <span>•</span>
              <span>{week.branchName}</span>
            </div>
            <h2 className="text-lg sm:text-xl font-bold text-slate-900">
              {draft.date ? formatVietnameseDate(draft.date) : dayOfWeekLabel(draft.dayOfWeek)}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {dirty && (
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleSave()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-xs font-semibold cursor-pointer"
              >
                <Save size={14} />
                {saving ? "Đang lưu..." : "Lưu kế hoạch ngày"}
              </button>
            )}
            <button
              type="button"
              disabled={exporting}
              onClick={() => void handleExport()}
              title="Xuất file Word đầy đủ Kế hoạch ngày kèm Giáo án chi tiết"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer"
            >
              <Download size={14} />
              {exporting ? "Đang xuất..." : "Xuất Word Ngày"}
            </button>
          </div>
        </div>

        {/* 2 Tab chính: mặc định mở thẳng Giáo án & Học liệu */}
        <div className="px-4 sm:px-5 border-t border-slate-100 bg-slate-50/50 flex flex-wrap items-center gap-1.5 pt-2">
          <button
            type="button"
            onClick={() => setActiveTab("lesson")}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-t-xl border-b-2 transition cursor-pointer ${
              activeTab === "lesson"
                ? "border-orange-500 text-orange-700 bg-white"
                : "border-transparent text-slate-500 hover:text-slate-700"
            }`}
          >
            <BookOpen size={14} />
            <span>Giáo án & Học liệu</span>
            {draft.isHoliday ? (
              <span className="px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px]">
                Nghỉ lễ
              </span>
            ) : linkedLesson ? (
              <span className="px-1.5 py-0.5 rounded-full bg-emerald-100 text-emerald-700 text-[10px]">
                Đã có
              </span>
            ) : (
              <span className="px-1.5 py-0.5 rounded-full bg-slate-200/80 text-slate-600 text-[10px]">
                Chưa soạn
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("daily")}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-t-xl border-b-2 transition cursor-pointer ${
              activeTab === "daily"
                ? "border-orange-500 text-orange-700 bg-white"
                : "border-transparent text-slate-500 hover:text-slate-700"
            }`}
          >
            <CalendarDays size={14} />
            <span>Ngoài trời, Chiều & Nhật ký</span>
            {dirty && <span className="w-2 h-2 rounded-full bg-orange-500" title="Có thay đổi chưa lưu" />}
          </button>
        </div>
      </div>

      {/* ==================== TAB 1: GIÁO ÁN & HỌC LIỆU ==================== */}
      {activeTab === "lesson" && (
        <>
          {draft.isHoliday ? (
            <div className="bg-amber-50/70 rounded-2xl border border-amber-200 p-5 text-xs text-amber-900 space-y-2">
              <div className="font-bold text-sm">
                Ngày nghỉ lễ / sự kiện: {draft.eventLabel || "Chưa ghi tên sự kiện"}
              </div>
              <p className="text-amber-800/90">
                Ngày này đang được đánh dấu là ngày nghỉ/sự kiện nên không xếp tiết Hoạt động học.
              </p>
              <button
                type="button"
                onClick={() => setActiveTab("daily")}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-amber-300 text-amber-900 hover:bg-amber-100/60 font-semibold cursor-pointer"
              >
                Chỉnh sửa ở tab Ngoài trời, Chiều & Nhật ký
              </button>
            </div>
          ) : linkedLesson ? (
            <LessonDetailPanel
              embedded
              lesson={linkedLesson}
              profile={profile}
              assets={lessonAssets}
              onSave={onSaveLesson}
              onRequestAiRevise={onRequestAiRevise}
              onRequestAiAsset={onRequestAiAsset}
              onUploadFile={onUploadFile}
              onLaunchGame={onLaunchGame}
              onLaunchSlide={onLaunchSlide}
              onLaunchWorksheet={onLaunchWorksheet}
            />
          ) : (
            <div className="bg-gradient-to-br from-orange-50/80 to-amber-50/40 rounded-2xl border-2 border-orange-200 p-4 sm:p-5 space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-bold uppercase tracking-wide text-orange-700">
                  II. Hoạt động học chính trong ngày (Chưa có giáo án chi tiết)
                </div>
                <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={draft.isHoliday}
                    onChange={(e) => {
                      setDraft({ ...draft, isHoliday: e.target.checked });
                      setDirty(true);
                    }}
                  />
                  Đánh dấu ngày nghỉ / sự kiện
                </label>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5">
                <input
                  type="text"
                  value={draft.learningActivity.domain}
                  onChange={(e) => {
                    setDraft({
                      ...draft,
                      learningActivity: { ...draft.learningActivity, domain: e.target.value },
                    });
                    setDirty(true);
                  }}
                  placeholder="Lĩnh vực phát triển"
                  className="md:col-span-4 px-3 py-2 text-xs font-semibold rounded-xl bg-white border border-orange-200 outline-none"
                />
                <input
                  type="text"
                  value={draft.learningActivity.topic}
                  onChange={(e) => {
                    setDraft({
                      ...draft,
                      learningActivity: { ...draft.learningActivity, topic: e.target.value },
                    });
                    setDirty(true);
                  }}
                  placeholder="Tên đề tài hoạt động học (vd: Thêm bớt trong phạm vi 8)..."
                  className="md:col-span-8 px-3 py-2 text-sm font-semibold rounded-xl bg-white border border-orange-200 outline-none"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  disabled={creatingLesson}
                  onClick={() => void handleCreateLesson()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-semibold shadow-xs cursor-pointer"
                >
                  <FilePlus2 size={14} />
                  {creatingLesson ? "Đang tạo giáo án..." : "Tạo Giáo án chi tiết"}
                </button>
                <button
                  type="button"
                  onClick={() => void onRequestAiLesson(week, draft)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-xs font-semibold shadow-xs cursor-pointer"
                >
                  <Sparkles size={14} />
                  Nhờ AI soạn chi tiết
                </button>
              </div>
            </div>
          )}
        </>
      )}

      {/* ==================== TAB 2: NGOÀI TRỜI, CHIỀU & NHẬT KÝ NGÀY ==================== */}
      {activeTab === "daily" && (
        <div className="space-y-4 text-xs">
          {/* Đánh dấu ngày nghỉ / tên đề tài ngày */}
          <div className="bg-white rounded-2xl border border-slate-200/80 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="font-bold text-slate-700">Thông tin ngày & Sự kiện</div>
              <label className="inline-flex items-center gap-1.5 text-slate-600 cursor-pointer">
                <input
                  type="checkbox"
                  checked={draft.isHoliday}
                  onChange={(e) => {
                    setDraft({ ...draft, isHoliday: e.target.checked });
                    setDirty(true);
                  }}
                />
                Đánh dấu ngày nghỉ / sự kiện
              </label>
            </div>

            {draft.isHoliday ? (
              <input
                type="text"
                value={draft.eventLabel}
                onChange={(e) => {
                  setDraft({ ...draft, eventLabel: e.target.value });
                  setDirty(true);
                }}
                placeholder="Ví dụ: Nghỉ lễ 30/4 hoặc Ngày hội Bé vui Tết Trung thu"
                className="w-full px-3.5 py-2 text-sm rounded-xl bg-amber-50/40 border border-amber-300 outline-none"
              />
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5">
                <input
                  type="text"
                  value={draft.learningActivity.domain}
                  onChange={(e) => {
                    setDraft({
                      ...draft,
                      learningActivity: { ...draft.learningActivity, domain: e.target.value },
                    });
                    setDirty(true);
                  }}
                  placeholder="Lĩnh vực phát triển"
                  className="md:col-span-4 px-3 py-2 text-xs font-semibold rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-orange-400 outline-none"
                />
                <input
                  type="text"
                  value={draft.learningActivity.topic}
                  onChange={(e) => {
                    setDraft({
                      ...draft,
                      learningActivity: { ...draft.learningActivity, topic: e.target.value },
                    });
                    setDirty(true);
                  }}
                  placeholder="Tên đề tài hoạt động học trong ngày..."
                  className="md:col-span-8 px-3 py-2 text-xs font-semibold rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-orange-400 outline-none"
                />
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-white rounded-2xl border border-slate-200/80 p-4 space-y-2.5">
              <div className="font-bold text-slate-700">III & IV. Chơi ngoài trời & Hoạt động chiều</div>
              <div className="flex items-center gap-2">
                <span className="text-slate-500 shrink-0">Mã ngoài trời:</span>
                <select
                  value={draft.outdoorRefCode}
                  onChange={(e) => {
                    setDraft({ ...draft, outdoorRefCode: e.target.value });
                    setDirty(true);
                  }}
                  className="px-2.5 py-1 rounded-lg border border-slate-200 bg-white font-semibold"
                >
                  <option value="ND1">ND1</option>
                  <option value="ND2">ND2</option>
                  <option value="ND3">ND3</option>
                  <option value="ND4">ND4</option>
                  <option value="ND5">ND5</option>
                </select>
              </div>
              <AutoResizeTextarea
                rows={3}
                value={draft.afternoonActivity}
                onChange={(e) => {
                  setDraft({ ...draft, afternoonActivity: e.target.value });
                  setDirty(true);
                }}
                placeholder="Hoạt động chiều: Ôn kiến thức mới, chơi tự do, nêu gương cuối ngày..."
                className="w-full p-2.5 rounded-xl border border-slate-200 outline-none focus:border-orange-400"
              />
            </div>

            <div className="bg-white rounded-2xl border border-slate-200/80 p-4 space-y-2.5">
              <div className="font-bold text-slate-700">VI. Nhật ký ngày (tự đồng bộ từ Điểm danh ngày)</div>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={draft.diary.attendance}
                  onChange={(e) => {
                    setDraft({
                      ...draft,
                      diary: { ...draft.diary, attendance: e.target.value, editedByUser: true },
                    });
                    setDirty(true);
                  }}
                  placeholder="Sĩ số (vd: 28/28)"
                  className="px-2.5 py-1.5 rounded-lg border border-slate-200"
                />
                <input
                  type="text"
                  value={draft.diary.absentCount}
                  onChange={(e) => {
                    setDraft({
                      ...draft,
                      diary: { ...draft.diary, absentCount: e.target.value, editedByUser: true },
                    });
                    setDirty(true);
                  }}
                  placeholder="Vắng (vd: 0)"
                  className="px-2.5 py-1.5 rounded-lg border border-slate-200"
                />
              </div>
              <input
                type="text"
                value={draft.diary.absentReason}
                onChange={(e) => {
                  setDraft({
                    ...draft,
                    diary: { ...draft.diary, absentReason: e.target.value, editedByUser: true },
                  });
                  setDirty(true);
                }}
                placeholder="Lý do vắng..."
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200"
              />
              <AutoResizeTextarea
                rows={2}
                value={draft.diary.knowledgeSkills}
                onChange={(e) => {
                  setDraft({
                    ...draft,
                    diary: { ...draft.diary, knowledgeSkills: e.target.value, editedByUser: true },
                  });
                  setDirty(true);
                }}
                placeholder="Đánh giá kiến thức, kỹ năng, thái độ của trẻ cuối ngày..."
                className="w-full p-2.5 rounded-xl border border-slate-200 outline-none focus:border-orange-400"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
