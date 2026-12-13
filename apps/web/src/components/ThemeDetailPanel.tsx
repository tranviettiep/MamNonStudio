import React, { useEffect, useState } from "react";
import {
  AlertTriangle,
  BookOpenCheck,
  CalendarClock,
  ChevronDown,
  ChevronRight,
  Download,
  Plus,
  Save,
  Sparkles,
  Trash2,
} from "lucide-react";
import {
  buildFullThemeDocxBlob,
  buildThemeDocxBlob,
  formatShortVnDate,
  sanitizeVietnameseFileName,
  type ClassProfile,
  type LessonPlan,
  type ThemePlan,
  type WeekPlan,
} from "@mamnonstudio/shared";
import { downloadBlob } from "../lib/download";
import { getThemeStyle } from "../lib/themeStyles";
import { ThemeIcon } from "./ThemeIcon";
import { AutoResizeTextarea } from "./AutoResizeTextarea";

interface ThemeDetailPanelProps {
  theme: ThemePlan;
  weeks: WeekPlan[];
  lessonsById: Record<string, LessonPlan>;
  profile: ClassProfile;
  onSave: (theme: ThemePlan) => Promise<void>;
  onDelete: (themeId: string) => Promise<void>;
  onToggleSchedule: (theme: ThemePlan, schedule: boolean) => Promise<void>;
  onSelectWeek: (weekId: string) => void;
  onRequestAi: (theme: ThemePlan) => Promise<void>;
}

export const ThemeDetailPanel: React.FC<ThemeDetailPanelProps> = ({
  theme,
  weeks,
  lessonsById,
  profile,
  onSave,
  onDelete,
  onToggleSchedule,
  onSelectWeek,
  onRequestAi,
}) => {
  const [draft, setDraft] = useState<ThemePlan>(theme);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [exportingMode, setExportingMode] = useState<"summary" | "full" | null>(null);
  const [openSection, setOpenSection] = useState<"weeks" | "goals" | "prep">("weeks");

  useEffect(() => {
    setDraft(theme);
    setDirty(false);
  }, [theme]);

  const style = getThemeStyle(draft.colorToken);
  const isScheduled = draft.orderIndex !== null;
  const linkedWeeks = [...weeks].sort((a, b) => a.weekInTheme - b.weekInTheme);
  const totalLessonCount = linkedWeeks.reduce(
    (sum, w) =>
      sum +
      w.days.filter((d) => Boolean(d.learningActivity.lessonId && lessonsById[d.learningActivity.lessonId])).length,
    0,
  );

  const handleSave = async () => {
    setSaving(true);
    try {
      await onSave(draft);
      setDirty(false);
    } finally {
      setSaving(false);
    }
  };

  const handleExportSummary = async () => {
    setExportingMode("summary");
    try {
      const blob = await buildThemeDocxBlob(draft, linkedWeeks, profile);
      const datePart = draft.startDate ? `${draft.startDate}_` : "";
      downloadBlob(blob, `KeHoachChuDe_${datePart}${sanitizeVietnameseFileName(draft.themeName)}.docx`);
    } finally {
      setExportingMode(null);
    }
  };

  const handleExportFull = async () => {
    setExportingMode("full");
    try {
      const blob = await buildFullThemeDocxBlob(draft, linkedWeeks, lessonsById, profile);
      const datePart = draft.startDate ? `${draft.startDate}_` : "";
      downloadBlob(blob, `TronBoChuDe_${datePart}${sanitizeVietnameseFileName(draft.themeName)}.docx`);
    } finally {
      setExportingMode(null);
    }
  };

  const updateGoal = (idx: number, patch: Partial<ThemePlan["goals"][number]>) => {
    setDraft((prev) => {
      const goals = [...prev.goals];
      goals[idx] = { ...goals[idx], ...patch, editedByUser: true };
      return { ...prev, goals };
    });
    setDirty(true);
  };

  const addGoalRow = () => {
    setDraft((prev) => ({
      ...prev,
      goals: [
        ...prev.goals,
        {
          id: `g_${Date.now()}`,
          domain: "Phát triển nhận thức",
          mtCode: "",
          objective: "",
          content: "",
          educationalActivity: "",
        },
      ],
    }));
    setDirty(true);
  };

  return (
    <div className="w-full space-y-5">
      {/* Header tinh gọn */}
      <div className={`rounded-2xl border-2 ${style.border} bg-white p-4 sm:p-5 shadow-xs`}>
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3.5 sm:gap-4">
          <div className="flex items-start gap-3 sm:gap-3.5 min-w-0 flex-1">
            <div className={`w-10 h-10 sm:w-11 sm:h-11 rounded-2xl ${style.badgeBg} ${style.badgeText} flex items-center justify-center shrink-0`}>
              <ThemeIcon iconKey={draft.iconKey} size={20} />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 mb-1">
                <span className="font-semibold uppercase tracking-wide">Kế hoạch chủ đề</span>
                <span>•</span>
                <span>{draft.weekCount} tuần</span>
                {isScheduled && draft.startDate && draft.endDate ? (
                  <>
                    <span>•</span>
                    <span className="text-emerald-700 font-medium whitespace-nowrap">
                      {formatShortVnDate(draft.startDate)} – {formatShortVnDate(draft.endDate)}
                    </span>
                  </>
                ) : (
                  <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 font-medium">
                    Chưa xếp lịch
                  </span>
                )}
              </div>
              <input
                type="text"
                value={draft.themeName}
                onChange={(e) => {
                  setDraft({ ...draft, themeName: e.target.value });
                  setDirty(true);
                }}
                className="w-full text-lg sm:text-xl font-bold text-slate-900 bg-transparent border-b border-transparent hover:border-slate-200 focus:border-orange-400 outline-none pb-0.5"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {dirty && (
              <button
                type="button"
                disabled={saving}
                onClick={handleSave}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-xs font-semibold shadow-xs cursor-pointer"
              >
                <Save size={14} />
                {saving ? "Đang lưu..." : "Lưu thay đổi"}
              </button>
            )}
            <button
              type="button"
              onClick={() => onRequestAi(draft)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-violet-50 text-violet-700 hover:bg-violet-100 text-xs font-semibold cursor-pointer"
            >
              <Sparkles size={14} />
              Gửi AI soạn
            </button>
            <button
              type="button"
              disabled={exportingMode !== null}
              onClick={handleExportSummary}
              title="Xuất bản tóm tắt Khung Chủ đề (~5–6 trang)"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-60 text-slate-700 text-xs font-semibold cursor-pointer"
            >
              <Download size={14} />
              {exportingMode === "summary" ? "Đang xuất..." : "Xuất khung"}
            </button>
            <button
              type="button"
              disabled={exportingMode !== null}
              onClick={handleExportFull}
              title={`Xuất trọn bộ 1 file Word gồm Khung chủ đề + ${linkedWeeks.length} Kế hoạch tuần + Kế hoạch ngày & ${totalLessonCount} Giáo án chi tiết`}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white text-xs font-semibold cursor-pointer"
            >
              <BookOpenCheck size={14} />
              {exportingMode === "full" ? "Đang gộp Word..." : "Xuất trọn bộ"}
            </button>
          </div>
        </div>

        {/* Thanh cài đặt nhanh 1 dòng */}
        <div className="mt-4 pt-3.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onToggleSchedule(draft, !isScheduled)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium cursor-pointer"
            >
              <CalendarClock size={13} />
              {isScheduled ? "Rút về kho chưa xếp lịch" : "Đưa vào lịch năm học 35 tuần"}
            </button>

            <label className="inline-flex flex-wrap items-center gap-1.5 text-slate-500">
              Ngày bắt đầu riêng (tùy chọn):
              <input
                type="date"
                value={draft.overrideStartDate || ""}
                onChange={(e) => {
                  setDraft({ ...draft, overrideStartDate: e.target.value });
                  setDirty(true);
                }}
                className="px-2 py-1 rounded-lg border border-slate-200 text-slate-700 text-xs"
              />
            </label>
          </div>

          <button
            type="button"
            onClick={() => {
              if (window.confirm(`Xóa chủ đề "${draft.themeName}" và các tuần bên trong?`)) {
                void onDelete(draft.id);
              }
            }}
            className="inline-flex items-center gap-1 text-slate-400 hover:text-red-600 cursor-pointer"
          >
            <Trash2 size={13} />
            Xóa chủ đề
          </button>
        </div>
      </div>

      {/* Cảnh báo QA nếu có */}
      {draft.qaFlags.length > 0 && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900 space-y-1">
          <div className="font-bold flex items-center gap-1.5">
            <AlertTriangle size={14} className="text-amber-600" />
            Lưu ý soát lỗi ({draft.qaFlags.length})
          </div>
          {draft.qaFlags.map((flag, i) => (
            <div key={i} className="pl-5">• {flag.message}</div>
          ))}
        </div>
      )}

      {/* 3 Tab nội dung tinh gọn (tránh dàn trải dài) */}
      <div className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden shadow-xs">
        <div className="flex border-b border-slate-100 px-3 pt-2 gap-1">
          {[
            { id: "weeks", label: `Các tuần nhánh (${linkedWeeks.length})` },
            { id: "goals", label: `I. Mục tiêu MT/CS (${draft.goals.length})` },
            { id: "prep", label: "II. Chuẩn bị" },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setOpenSection(tab.id as "weeks" | "goals" | "prep")}
              className={`px-3.5 py-2 text-xs font-semibold rounded-t-xl border-b-2 transition cursor-pointer ${
                openSection === tab.id
                  ? "border-orange-500 text-orange-700 bg-orange-50/40"
                  : "border-transparent text-slate-500 hover:text-slate-700"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="p-4">
          {openSection === "weeks" && (
            <div className="space-y-2">
              {linkedWeeks.map((week) => (
                <button
                  key={week.id}
                  type="button"
                  onClick={() => onSelectWeek(week.id)}
                  className="w-full text-left flex items-center justify-between gap-3 p-3 rounded-xl border border-slate-200/80 hover:border-orange-300 hover:bg-orange-50/30 transition cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className={`w-7 h-7 rounded-full ${style.badgeBg} ${style.badgeText} text-xs font-bold flex items-center justify-center shrink-0`}>
                      {week.weekInTheme}
                    </span>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-slate-800 truncate">
                        {week.branchName}
                      </div>
                      <div className="text-xs text-slate-400">
                        {isScheduled ? `Tuần ${week.weekNumber}` : `Tuần ${week.weekInTheme}`}
                        {week.startDate && week.endDate
                          ? ` • ${formatShortVnDate(week.startDate)} – ${formatShortVnDate(week.endDate)}`
                          : " • Chưa gắn ngày"}
                      </div>
                    </div>
                  </div>
                  <ChevronRight size={16} className="text-slate-400 shrink-0" />
                </button>
              ))}
            </div>
          )}

          {openSection === "goals" && (
            <div className="space-y-3">
              <div className="space-y-2">
                {draft.goals.map((row, idx) => (
                  <div
                    key={row.id || idx}
                    className="grid grid-cols-1 md:grid-cols-12 gap-2 p-3 rounded-xl bg-slate-50/80 border border-slate-200/70 text-xs"
                  >
                    <input
                      type="text"
                      value={row.domain}
                      onChange={(e) => updateGoal(idx, { domain: e.target.value })}
                      placeholder="Lĩnh vực"
                      className="md:col-span-3 px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 font-semibold"
                    />
                    <input
                      type="text"
                      value={row.mtCode}
                      onChange={(e) => updateGoal(idx, { mtCode: e.target.value })}
                      placeholder="Mã MT/CS"
                      className="md:col-span-2 px-2.5 py-1.5 rounded-lg bg-white border border-slate-200"
                    />
                    <AutoResizeTextarea
                      rows={1}
                      value={row.objective}
                      onChange={(e) => updateGoal(idx, { objective: e.target.value })}
                      placeholder="Mục tiêu cần đạt..."
                      className="md:col-span-7 px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 outline-none focus:border-orange-400"
                    />
                  </div>
                ))}
              </div>
              <button
                type="button"
                onClick={addGoalRow}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-orange-600 hover:text-orange-700 cursor-pointer"
              >
                <Plus size={14} />
                Thêm dòng mục tiêu
              </button>
            </div>
          )}

          {openSection === "prep" && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              {(
                [
                  ["inClass", "Đồ dùng trong lớp"],
                  ["outOfClass", "Đồ dùng ngoài lớp"],
                  ["classroomDecoration", "Trang trí môi trường lớp"],
                  ["parentCoordination", "Phối hợp phụ huynh"],
                ] as const
              ).map(([field, label]) => (
                <div key={field}>
                  <label className="block font-semibold text-slate-600 mb-1.5">{label}</label>
                  <AutoResizeTextarea
                    rows={3}
                    value={(draft.preparation[field] ?? []).join("\n")}
                    onChange={(e) => {
                      const lines = e.target.value.split("\n");
                      setDraft({
                        ...draft,
                        preparation: { ...draft.preparation, [field]: lines, editedByUser: true },
                      });
                      setDirty(true);
                    }}
                    placeholder="Mỗi ý 1 dòng..."
                    className="w-full p-2.5 rounded-xl border border-slate-200 focus:border-orange-400 outline-none"
                  />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
