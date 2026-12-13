import React, { useMemo, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  BookCheck,
  CalendarClock,
  ChevronDown,
  ChevronRight,
  Clock,
  FileText,
  FolderPlus,
  Plus,
  Search,
  Sparkles,
  X,
} from "lucide-react";
import {
  dayOfWeekShortLabel,
  formatCompactVnDate,
  type DayPlan,
  type LessonPlan,
  type SchoolYear,
  type ThemePlan,
  type WeekPlan,
} from "@mamnonstudio/shared";
import { getThemeStyle } from "../lib/themeStyles";
import { ThemeIcon } from "./ThemeIcon";

export type SelectionTarget =
  | { kind: "theme"; themeId: string }
  | { kind: "week"; themeId?: string; weekId: string }
  | { kind: "day"; themeId?: string; weekId: string; dayId: string }
  | { kind: "lesson"; lessonId: string; weekId?: string; dayId?: string };

interface AcademicYearSidebarProps {
  schoolYear: SchoolYear | null;
  themes: ThemePlan[];
  weeks: WeekPlan[];
  lessons: LessonPlan[];
  selection: SelectionTarget | null;
  onSelect: (target: SelectionTarget) => void;
  onOpenCreateTheme: (scheduled: boolean) => void;
  onReorderTheme: (themeId: string, direction: "up" | "down") => void;
  onToggleSchedule: (theme: ThemePlan, schedule: boolean) => void;
  onCloseDrawer?: () => void;
  embedded?: boolean;
}

export const AcademicYearSidebar: React.FC<AcademicYearSidebarProps> = ({
  schoolYear,
  themes,
  weeks,
  lessons,
  selection,
  onSelect,
  onOpenCreateTheme,
  onReorderTheme,
  onToggleSchedule,
  onCloseDrawer,
  embedded = false,
}) => {
  const [query, setQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [expandedThemes, setExpandedThemes] = useState<Record<string, boolean>>(() => {
    const first = themes.find((t) => t.orderIndex !== null);
    return first ? { [first.id]: true } : {};
  });
  const [expandedWeeks, setExpandedWeeks] = useState<Record<string, boolean>>({});

  const lessonsById = useMemo(() => new Map(lessons.map((l) => [l.id, l])), [lessons]);

  const weeksByTheme = useMemo(() => {
    const map = new Map<string, WeekPlan[]>();
    for (const w of weeks) {
      const key = w.themeId || "__orphan__";
      const list = map.get(key) ?? [];
      list.push(w);
      map.set(key, list);
    }
    for (const list of map.values()) {
      list.sort((a, b) => a.weekInTheme - b.weekInTheme);
    }
    return map;
  }, [weeks]);

  const normQuery = query.trim().toLowerCase();

  const matchesSearch = (theme: ThemePlan, themeWeeks: WeekPlan[]): boolean => {
    if (!normQuery) return true;
    if (theme.themeName.toLowerCase().includes(normQuery)) return true;
    return themeWeeks.some(
      (w) =>
        w.branchName.toLowerCase().includes(normQuery) ||
        w.days.some((d) => d.learningActivity.topic.toLowerCase().includes(normQuery)),
    );
  };

  const scheduledThemes = useMemo(
    () =>
      themes
        .filter((t) => t.orderIndex !== null)
        .sort((a, b) => (a.orderIndex ?? 999) - (b.orderIndex ?? 999))
        .filter((t) => matchesSearch(t, weeksByTheme.get(t.id) ?? [])),
    [themes, weeksByTheme, normQuery],
  );

  const unscheduledThemes = useMemo(
    () =>
      themes
        .filter((t) => t.orderIndex === null)
        .filter((t) => matchesSearch(t, weeksByTheme.get(t.id) ?? [])),
    [themes, weeksByTheme, normQuery],
  );

  const scheduledWeekTotal = useMemo(
    () =>
      themes
        .filter((t) => t.orderIndex !== null)
        .reduce((sum, t) => sum + (t.weekCount || 0), 0),
    [themes],
  );

  const totalTargetWeeks = schoolYear?.totalWeeks ?? 35;

  const toggleTheme = (themeId: string) => {
    setExpandedThemes((prev) => ({ ...prev, [themeId]: !prev[themeId] }));
  };

  const toggleWeek = (weekId: string) => {
    setExpandedWeeks((prev) => ({ ...prev, [weekId]: !prev[weekId] }));
  };

  const handleSelectAndMaybeClose = (target: SelectionTarget, closeAfter = false) => {
    onSelect(target);
    if (closeAfter && onCloseDrawer) {
      onCloseDrawer();
    }
  };

  const renderDayRow = (theme: ThemePlan, week: WeekPlan, day: DayPlan) => {
    const isDaySelected =
      (selection?.kind === "day" && selection.dayId === day.id) ||
      (selection?.kind === "lesson" && selection.dayId === day.id);
    const linkedLesson = day.learningActivity.lessonId
      ? lessonsById.get(day.learningActivity.lessonId)
      : undefined;

    return (
      <div
        key={day.id}
        className={`group flex items-center justify-between gap-2 px-2.5 py-2 sm:py-1.5 rounded-lg text-xs transition cursor-pointer ${
          isDaySelected
            ? "bg-orange-100/80 text-orange-950 font-semibold"
            : "hover:bg-slate-100/90 text-slate-600"
        }`}
        onClick={() =>
          handleSelectAndMaybeClose(
            { kind: "day", themeId: theme.id, weekId: week.id, dayId: day.id },
            true,
          )
        }
      >
        <div className="flex items-center gap-2 min-w-0">
          <span
            className={`shrink-0 w-7 text-center py-0.5 rounded-md text-[10.5px] font-bold ${
              day.isHoliday
                ? "bg-amber-100 text-amber-800"
                : isDaySelected
                  ? "bg-orange-500 text-white"
                  : "bg-slate-200/80 text-slate-600"
            }`}
          >
            {dayOfWeekShortLabel(day.dayOfWeek)}
          </span>
          <div className="min-w-0">
            <div className="truncate">
              {day.isHoliday
                ? day.eventLabel || "Nghỉ lễ / Sự kiện"
                : day.learningActivity.topic?.trim() || day.learningActivity.domain}
            </div>
            {day.date && (
              <div className="text-[10px] text-slate-400">{formatCompactVnDate(day.date)}</div>
            )}
          </div>
        </div>

        {linkedLesson ? (
          <button
            type="button"
            title={`Mở giáo án: ${linkedLesson.topic}`}
            onClick={(e) => {
              e.stopPropagation();
              handleSelectAndMaybeClose(
                {
                  kind: "lesson",
                  lessonId: linkedLesson.id,
                  weekId: week.id,
                  dayId: day.id,
                },
                true,
              );
            }}
            className="shrink-0 inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-emerald-100 text-emerald-700 hover:bg-emerald-200 text-[10px] font-semibold cursor-pointer"
          >
            <BookCheck size={11} />
            Giáo án
          </button>
        ) : (
          <span className="shrink-0 w-2 h-2 rounded-full bg-slate-200" title="Chưa có giáo án chi tiết" />
        )}
      </div>
    );
  };

  const renderThemeCard = (
    theme: ThemePlan,
    index: number,
    totalInGroup: number,
    isScheduled: boolean,
  ) => {
    const style = getThemeStyle(theme.colorToken);
    const themeWeeks = weeksByTheme.get(theme.id) ?? [];
    const isExpanded = Boolean(expandedThemes[theme.id]) || Boolean(normQuery);
    const isThemeSelected = selection?.kind === "theme" && selection.themeId === theme.id;

    return (
      <div
        key={theme.id}
        className={`rounded-2xl border-2 transition-all overflow-hidden bg-white ${style.border} ${
          isThemeSelected ? `ring-2 ${style.ring} shadow-sm` : "hover:shadow-sm"
        }`}
      >
        {/* Header Chủ đề giống ảnh mẫu */}
        <div
          className={`flex items-center justify-between gap-2 px-3 py-2.5 cursor-pointer select-none ${style.headerBg}`}
          onClick={() => {
            onSelect({ kind: "theme", themeId: theme.id });
            if (!isExpanded) toggleTheme(theme.id);
          }}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className={`w-8 h-8 rounded-xl ${style.badgeBg} ${style.badgeText} flex items-center justify-center shrink-0 shadow-xs`}
            >
              <ThemeIcon iconKey={theme.iconKey} size={16} />
            </div>
            <div className="min-w-0">
              <div className="text-[13.5px] font-bold text-slate-800 leading-snug line-clamp-2">
                {theme.themeName}
              </div>
              {isScheduled && theme.startDate && theme.endDate && (
                <div className="text-[10.5px] text-slate-500">
                  {formatCompactVnDate(theme.startDate)} – {formatCompactVnDate(theme.endDate)}
                </div>
              )}
              {!isScheduled && (
                <div className="text-[10.5px] text-slate-400">Chưa gắn vào lịch</div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <span className="text-xs font-semibold text-slate-500 whitespace-nowrap">
              {theme.weekCount} tuần
            </span>
            <button
              type="button"
              aria-label={isExpanded ? "Thu gọn chủ đề" : "Mở rộng chủ đề"}
              onClick={(e) => {
                e.stopPropagation();
                toggleTheme(theme.id);
              }}
              className="p-1 rounded-lg text-slate-500 hover:bg-white/70 cursor-pointer"
            >
              {isExpanded ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
            </button>
          </div>
        </div>

        {/* Danh sách Kế hoạch tuần bên trong Chủ đề */}
        {isExpanded && (
          <div className="divide-y divide-slate-100 bg-white">
            {themeWeeks.map((week) => {
              const isWeekExpanded = Boolean(expandedWeeks[week.id]) || Boolean(normQuery);
              const isWeekSelected = selection?.kind === "week" && selection.weekId === week.id;
              const linkedCount = week.days.filter((d) => Boolean(d.learningActivity.lessonId)).length;

              return (
                <div key={week.id}>
                  <div
                    className={`flex items-center justify-between gap-2 px-3 py-2 cursor-pointer transition ${
                      isWeekSelected ? "bg-orange-50/70" : "hover:bg-slate-50"
                    }`}
                    onClick={() => {
                      onSelect({ kind: "week", themeId: theme.id, weekId: week.id });
                      if (!isWeekExpanded) toggleWeek(week.id);
                    }}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`w-6 h-6 rounded-full ${style.badgeBg} ${style.badgeText} text-xs font-bold flex items-center justify-center shrink-0`}
                        title={
                          isScheduled
                            ? `Tuần ${week.weekNumber} năm học (Tuần ${week.weekInTheme} của chủ đề)`
                            : `Tuần ${week.weekInTheme}`
                        }
                      >
                        {week.weekInTheme}
                      </span>
                      <div className="min-w-0">
                        <div className="text-[12.5px] font-semibold text-slate-700 leading-snug truncate">
                          {week.branchName}
                        </div>
                        <div className="flex items-center gap-2 text-[10.5px] text-slate-400">
                          {isScheduled && <span>Tuần {week.weekNumber}</span>}
                          {week.startDate && week.endDate && (
                            <span>
                              {formatCompactVnDate(week.startDate)}–{formatCompactVnDate(week.endDate)}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <span
                        className={`inline-flex items-center gap-0.5 text-[10.5px] px-1.5 py-0.5 rounded-md font-medium ${
                          linkedCount > 0
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-slate-100 text-slate-400"
                        }`}
                        title={`${linkedCount}/5 ngày đã có giáo án chi tiết`}
                      >
                        <FileText size={10} />
                        {linkedCount}/5
                      </span>
                      <button
                        type="button"
                        aria-label="Mở danh sách ngày trong tuần"
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleWeek(week.id);
                        }}
                        className="p-1 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
                      >
                        {isWeekExpanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                      </button>
                    </div>
                  </div>

                  {/* Tầng 3: 5 ngày T2-T6 */}
                  {isWeekExpanded && (
                    <div className="px-2.5 pb-2 pt-1 bg-slate-50/60 space-y-0.5">
                      {week.days.map((day) => renderDayRow(theme, week, day))}
                    </div>
                  )}
                </div>
              );
            })}

            {/* Thanh thao tác nhỏ cuối thẻ chủ đề (xếp thứ tự / đưa vào lịch) */}
            <div className="px-3 py-1.5 bg-slate-50/70 flex items-center justify-between text-[11px] text-slate-500">
              {isScheduled ? (
                <>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={index === 0}
                      onClick={() => onReorderTheme(theme.id, "up")}
                      className="p-1 rounded hover:bg-white disabled:opacity-30 cursor-pointer"
                      title="Đẩy lên trước"
                    >
                      <ArrowUp size={12} />
                    </button>
                    <button
                      type="button"
                      disabled={index === totalInGroup - 1}
                      onClick={() => onReorderTheme(theme.id, "down")}
                      className="p-1 rounded hover:bg-white disabled:opacity-30 cursor-pointer"
                      title="Đẩy xuống sau"
                    >
                      <ArrowDown size={12} />
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => onToggleSchedule(theme, false)}
                    className="text-slate-400 hover:text-amber-700 transition cursor-pointer"
                  >
                    Tạm rút khỏi lịch
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => onToggleSchedule(theme, true)}
                  className="w-full py-1 rounded-lg bg-orange-50 text-orange-700 hover:bg-orange-100 font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer"
                >
                  <CalendarClock size={12} />
                  Đưa vào lịch năm học
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    );
  };

  const WrapperTag = embedded ? "div" : "aside";

  return (
    <WrapperTag
      className={
        embedded
          ? "w-full flex flex-col flex-1 min-h-0 bg-slate-50/40"
          : "w-full lg:w-[340px] xl:w-[360px] shrink-0 bg-white border-r border-slate-200/90 flex flex-col h-full"
      }
    >
      {/* Header Panel phải */}
      <div className={`${embedded ? "px-3 py-2.5" : "p-3.5"} border-b border-slate-100 space-y-2`}>
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <h2 className="text-[13px] font-bold text-slate-800 flex items-center gap-1.5 truncate">
              <Sparkles size={14} className="text-orange-500 shrink-0" />
              <span className="truncate">Năm học {schoolYear?.name || "35 tuần"}</span>
            </h2>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Đã xếp{" "}
              <span
                className={`font-bold ${
                  scheduledWeekTotal === totalTargetWeeks ? "text-emerald-600" : "text-orange-600"
                }`}
              >
                {scheduledWeekTotal}/{totalTargetWeeks} tuần
              </span>
            </p>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => {
                if (searchOpen && !query) {
                  setSearchOpen(false);
                } else if (searchOpen) {
                  setQuery("");
                  setSearchOpen(false);
                } else {
                  setSearchOpen(true);
                }
              }}
              className={`p-1.5 rounded-xl border transition shrink-0 cursor-pointer ${
                searchOpen || query
                  ? "bg-orange-50 border-orange-200 text-orange-600"
                  : "bg-white border-slate-200 text-slate-500 hover:bg-slate-100 hover:text-slate-700"
              }`}
              title={searchOpen ? "Đóng ô tìm kiếm" : "Tìm chủ đề, tuần nhánh, tên bài..."}
              aria-label="Tìm kiếm chủ đề, tuần nhánh, tên bài"
            >
              <Search size={14} />
            </button>
            <button
              type="button"
              onClick={() => onOpenCreateTheme(true)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-[11.5px] font-semibold shadow-xs transition whitespace-nowrap shrink-0 cursor-pointer"
              title="Thêm chủ đề mới vào lịch năm học"
            >
              <Plus size={13} className="shrink-0" />
              <span>Chủ đề</span>
            </button>
            {onCloseDrawer && !embedded && (
              <button
                type="button"
                onClick={onCloseDrawer}
                className="lg:hidden p-1.5 rounded-xl text-slate-500 hover:bg-slate-100 cursor-pointer"
                aria-label="Đóng danh sách chủ đề"
              >
                <X size={18} />
              </button>
            )}
          </div>
        </div>

        {/* Ô tìm kiếm thu gọn — chỉ mở khi bấm kính lúp để tối ưu không gian hiển thị */}
        {(searchOpen || query) && (
          <div className="relative">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Escape") {
                  setQuery("");
                  setSearchOpen(false);
                }
              }}
              placeholder="Tìm chủ đề, tuần nhánh, tên bài..."
              className="w-full pl-8 pr-8 py-1.5 text-xs rounded-xl bg-slate-100/80 border border-transparent focus:bg-white focus:border-orange-300 outline-none transition"
            />
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setSearchOpen(false);
              }}
              className="absolute right-2 top-1/2 -translate-y-1/2 p-0.5 rounded text-slate-400 hover:text-slate-600 cursor-pointer"
              aria-label="Đóng tìm kiếm"
            >
              <X size={13} />
            </button>
          </div>
        )}
      </div>

      {/* Thân cây 3 cấp có thể cuộn độc lập */}
      <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
        {scheduledThemes.map((theme, idx) =>
          renderThemeCard(theme, idx, scheduledThemes.length, true),
        )}

        {scheduledThemes.length === 0 && (
          <div className="text-center py-8 px-4 rounded-2xl border border-dashed border-slate-200 text-xs text-slate-400">
            Chưa có chủ đề nào trong lịch năm học.
          </div>
        )}

        {/* Nhóm Chủ đề soạn trước (Chưa xếp lịch) */}
        <div className="pt-3 mt-3 border-t border-dashed border-slate-200 space-y-2">
          <div className="flex items-center justify-between px-1">
            <span className="text-[11.5px] font-bold uppercase tracking-wide text-slate-500 flex items-center gap-1.5">
              <Clock size={13} className="text-slate-400" />
              Chưa xếp lịch ({unscheduledThemes.length})
            </span>
            <button
              type="button"
              onClick={() => onOpenCreateTheme(false)}
              className="text-[11.5px] font-semibold text-orange-600 hover:text-orange-700 inline-flex items-center gap-1 cursor-pointer"
            >
              <FolderPlus size={13} />
              Soạn trước
            </button>
          </div>

          {unscheduledThemes.length > 0 ? (
            <div className="space-y-2">
              {unscheduledThemes.map((theme, idx) =>
                renderThemeCard(theme, idx, unscheduledThemes.length, false),
              )}
            </div>
          ) : (
            <p className="text-[11.5px] text-slate-400 px-1 leading-relaxed">
              Chủ đề soạn trước chưa đính thời gian sẽ nằm gọn ở đây, sẵn sàng gắn vào năm học bất kỳ lúc nào.
            </p>
          )}
        </div>
      </div>
    </WrapperTag>
  );
};
