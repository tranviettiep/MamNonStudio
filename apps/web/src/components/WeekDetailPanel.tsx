import React, { useEffect, useState } from "react";
import {
  BookCheck,
  ChevronRight,
  Download,
  Save,
  Sparkles,
} from "lucide-react";
import {
  buildWeekDocxBlob,
  dayOfWeekLabel,
  formatCompactVnDate,
  formatShortVnDate,
  sanitizeVietnameseFileName,
  type ClassProfile,
  type LessonPlan,
  type WeekPlan,
} from "@mamnonstudio/shared";
import { downloadBlob } from "../lib/download";
import { AutoResizeTextarea } from "./AutoResizeTextarea";

interface WeekDetailPanelProps {
  week: WeekPlan;
  lessonsById: Record<string, LessonPlan>;
  profile: ClassProfile;
  onSave: (week: WeekPlan) => Promise<void>;
  onSelectDay: (dayId: string) => void;
  onSelectLesson: (lessonId: string, dayId: string) => void;
  onRequestAi: (week: WeekPlan) => Promise<void>;
}

export const WeekDetailPanel: React.FC<WeekDetailPanelProps> = ({
  week,
  lessonsById,
  profile,
  onSave,
  onSelectDay,
  onSelectLesson,
  onRequestAi,
}) => {
  const [draft, setDraft] = useState<WeekPlan>(week);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [activeTab, setActiveTab] = useState<"schedule" | "morning" | "outdoor" | "corners">(
    "schedule",
  );

  useEffect(() => {
    setDraft(week);
    setDirty(false);
  }, [week]);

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
      const blob = await buildWeekDocxBlob(draft, lessonsById, profile);
      const safeName = sanitizeVietnameseFileName(draft.branchName || draft.themeName);
      downloadBlob(blob, `KeHoachTuan_${draft.weekNumber}_${safeName}.docx`);
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="w-full space-y-5">
      {/* Header Tuần gọn */}
      <div className="bg-white rounded-2xl border border-slate-200/90 p-4 sm:p-5 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3.5 sm:gap-4">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 mb-1">
              <span className="px-2 py-0.5 rounded-full bg-orange-100 text-orange-700 font-bold">
                Tuần {draft.weekNumber}
              </span>
              <span>Chủ đề: {draft.themeName}</span>
              {draft.startDate && draft.endDate && (
                <>
                  <span>•</span>
                  <span className="font-medium text-slate-700 whitespace-nowrap">
                    {formatShortVnDate(draft.startDate)} – {formatShortVnDate(draft.endDate)}
                  </span>
                </>
              )}
            </div>
            <input
              type="text"
              value={draft.branchName}
              onChange={(e) => {
                setDraft({ ...draft, branchName: e.target.value });
                setDirty(true);
              }}
              className="w-full text-lg sm:text-xl font-bold text-slate-900 bg-transparent border-b border-transparent hover:border-slate-200 focus:border-orange-400 outline-none pb-0.5"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {dirty && (
              <button
                type="button"
                disabled={saving}
                onClick={handleSave}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-xs font-semibold cursor-pointer"
              >
                <Save size={14} />
                {saving ? "Đang lưu..." : "Lưu tuần"}
              </button>
            )}
            <button
              type="button"
              onClick={() => onRequestAi(draft)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-violet-50 text-violet-700 hover:bg-violet-100 text-xs font-semibold cursor-pointer"
            >
              <Sparkles size={14} />
              Gửi AI soạn tuần
            </button>
            <button
              type="button"
              disabled={exporting}
              onClick={handleExport}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer"
            >
              <Download size={14} />
              {exporting ? "Đang xuất..." : "Xuất Word Tuần"}
            </button>
          </div>
        </div>
      </div>

      {/* Tabs gọn: không nhồi 5 bảng cùng lúc */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="flex flex-wrap border-b border-slate-100 px-3 pt-2 gap-1">
          {[
            { id: "schedule", label: "Lịch 5 ngày (T2–T6)" },
            { id: "morning", label: "Đón trẻ & Thể dục sáng" },
            { id: "outdoor", label: `Chơi ngoài trời (${draft.outdoorContents.length})` },
            { id: "corners", label: `Hoạt động góc (${draft.cornerActivities.length})` },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id as typeof activeTab)}
              className={`px-3.5 py-2 text-xs font-semibold rounded-t-xl border-b-2 transition cursor-pointer ${
                activeTab === tab.id
                  ? "border-orange-500 text-orange-700 bg-orange-50/40"
                  : "border-transparent text-slate-500 hover:text-slate-700"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="p-4">
          {activeTab === "schedule" && (
            <div className="space-y-2">
              {draft.days.map((day) => {
                const linkedLesson = day.learningActivity.lessonId
                  ? lessonsById[day.learningActivity.lessonId]
                  : undefined;

                return (
                  <div
                    key={day.id}
                    onClick={() => onSelectDay(day.id)}
                    className="flex items-center justify-between gap-3 p-3 rounded-xl border border-slate-200/80 hover:border-orange-300 hover:bg-orange-50/30 transition cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-16 shrink-0 text-center py-1.5 rounded-xl bg-slate-100 text-slate-700">
                        <div className="text-xs font-bold">{dayOfWeekLabel(day.dayOfWeek)}</div>
                        {day.date && (
                          <div className="text-[10.5px] text-slate-500">
                            {formatCompactVnDate(day.date)}
                          </div>
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-orange-600">
                          {day.isHoliday ? "Ngày lễ / Sự kiện" : day.learningActivity.domain}
                        </div>
                        <div className="text-sm font-semibold text-slate-800 truncate">
                          {day.isHoliday
                            ? day.eventLabel || "Nghỉ lễ"
                            : day.learningActivity.topic?.trim() || "(Chưa điền tên đề tài)"}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {linkedLesson && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onSelectLesson(linkedLesson.id, day.id);
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-100 text-emerald-700 hover:bg-emerald-200 text-xs font-semibold cursor-pointer"
                        >
                          <BookCheck size={13} />
                          Mở giáo án
                        </button>
                      )}
                      <ChevronRight size={16} className="text-slate-400" />
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {activeTab === "morning" && (
            <div className="space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1.5">
                  Đón trẻ & Trò chuyện sáng
                </label>
                <AutoResizeTextarea
                  rows={3}
                  value={draft.greetingAndChat}
                  onChange={(e) => {
                    setDraft({ ...draft, greetingAndChat: e.target.value });
                    setDirty(true);
                  }}
                  className="w-full p-3 rounded-xl border border-slate-200 focus:border-orange-400 outline-none"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1.5">Thể dục sáng</label>
                <AutoResizeTextarea
                  rows={4}
                  value={draft.morningExercise}
                  onChange={(e) => {
                    setDraft({ ...draft, morningExercise: e.target.value });
                    setDirty(true);
                  }}
                  className="w-full p-3 rounded-xl border border-slate-200 focus:border-orange-400 outline-none"
                />
              </div>
            </div>
          )}

          {activeTab === "outdoor" && (
            <div className="space-y-3 text-xs">
              {draft.outdoorContents.map((item, idx) => (
                <div key={item.code || idx} className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 space-y-2">
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-700 font-bold">
                      {item.code}
                    </span>
                    <input
                      type="text"
                      value={item.title}
                      onChange={(e) => {
                        const next = [...draft.outdoorContents];
                        next[idx] = { ...next[idx], title: e.target.value, editedByUser: true };
                        setDraft({ ...draft, outdoorContents: next });
                        setDirty(true);
                      }}
                      className="flex-1 px-2.5 py-1 rounded-lg bg-white border border-slate-200 font-semibold"
                    />
                  </div>
                  <input
                    type="text"
                    value={item.activeGame}
                    placeholder="Trò chơi vận động..."
                    onChange={(e) => {
                      const next = [...draft.outdoorContents];
                      next[idx] = { ...next[idx], activeGame: e.target.value, editedByUser: true };
                      setDraft({ ...draft, outdoorContents: next });
                      setDirty(true);
                    }}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-slate-200"
                  />
                </div>
              ))}
            </div>
          )}

          {activeTab === "corners" && (
            <div className="space-y-3 text-xs">
              {draft.cornerActivities.map((corner, idx) => (
                <div key={idx} className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 space-y-2">
                  <div className="font-bold text-slate-700">{corner.cornerName}</div>
                  <AutoResizeTextarea
                    rows={2}
                    value={corner.content}
                    placeholder="Nội dung chơi ở góc..."
                    onChange={(e) => {
                      const next = [...draft.cornerActivities];
                      next[idx] = { ...next[idx], content: e.target.value, editedByUser: true };
                      setDraft({ ...draft, cornerActivities: next });
                      setDirty(true);
                    }}
                    className="w-full p-2.5 rounded-lg bg-white border border-slate-200 outline-none focus:border-orange-400"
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
