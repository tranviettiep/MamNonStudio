import React from "react";
import {
  Activity,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ClipboardCheck,
  FileSpreadsheet,
  FileText,
  Gamepad2,
  Layers,
  PanelLeftClose,
  PanelLeftOpen,
  Presentation,
  Users,
  X,
} from "lucide-react";
import type {
  LessonPlan,
  SchoolYear,
  TeachingAsset,
  TeachingAssetType,
  ThemePlan,
  WeekPlan,
} from "@mamnonstudio/shared";
import { AcademicYearSidebar, type SelectionTarget } from "./AcademicYearSidebar";

export type ModuleSection = "notebook" | "media" | "classroom";
export type MediaFilter = "all" | TeachingAssetType;
export type ClassroomTab = "attendance" | "monthly" | "health" | "assessments" | "roster";

interface AppSidebarProps {
  section: ModuleSection;
  onSelectSection: (section: ModuleSection) => void;
  mediaFilter: MediaFilter;
  onSelectMediaFilter: (filter: MediaFilter) => void;
  classroomTab: ClassroomTab;
  onSelectClassroomTab: (tab: ClassroomTab) => void;
  collapsed?: boolean;
  onToggleCollapse?: () => void;
  onCloseDrawer?: () => void;
  // Data for sub-trees & counts
  schoolYear: SchoolYear | null;
  themes: ThemePlan[];
  weeks: WeekPlan[];
  lessons: LessonPlan[];
  assets: TeachingAsset[];
  activeStudentCount: number;
  selection: SelectionTarget | null;
  onSelectNotebookTarget: (target: SelectionTarget) => void;
  onOpenCreateTheme: (scheduled: boolean) => void;
  onReorderTheme: (themeId: string, direction: "up" | "down") => void;
  onToggleSchedule: (theme: ThemePlan, schedule: boolean) => void;
}

export const AppSidebar: React.FC<AppSidebarProps> = ({
  section,
  onSelectSection,
  mediaFilter,
  onSelectMediaFilter,
  classroomTab,
  onSelectClassroomTab,
  collapsed = false,
  onToggleCollapse,
  onCloseDrawer,
  schoolYear,
  themes,
  weeks,
  lessons,
  assets,
  activeStudentCount,
  selection,
  onSelectNotebookTarget,
  onOpenCreateTheme,
  onReorderTheme,
  onToggleSchedule,
}) => {
  const mediaCounts = {
    all: assets.length,
    game: assets.filter((a) => a.assetType === "game").length,
    slide_html: assets.filter((a) => a.assetType === "slide_html").length,
    worksheet: assets.filter((a) => a.assetType === "worksheet").length,
    uploaded_file: assets.filter((a) => a.assetType === "uploaded_file").length,
  };

  if (collapsed && !onCloseDrawer) {
    const iconItems: Array<{
      id: ModuleSection;
      label: string;
      Icon: typeof BookOpen;
    }> = [
      { id: "notebook", label: "Sổ giáo án", Icon: BookOpen },
      { id: "media", label: "Trò chơi & Slide", Icon: Gamepad2 },
      { id: "classroom", label: "Quản lý lớp học", Icon: Users },
    ];

    return (
      <aside className="w-[62px] shrink-0 bg-white border-r border-slate-200/90 flex flex-col items-center py-3 gap-2 h-full">
        {onToggleCollapse && (
          <button
            type="button"
            onClick={onToggleCollapse}
            title="Mở rộng thanh điều hướng"
            className="w-10 h-10 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-600 flex items-center justify-center cursor-pointer mb-1"
          >
            <PanelLeftOpen size={17} />
          </button>
        )}
        {iconItems.map(({ id, label, Icon }) => {
          const active = section === id;
          return (
            <button
              key={id}
              type="button"
              title={label}
              onClick={() => onSelectSection(id)}
              className={`w-10 h-10 rounded-xl flex items-center justify-center transition cursor-pointer ${
                active
                  ? "bg-orange-500 text-white shadow-xs"
                  : "text-slate-500 hover:bg-slate-100 hover:text-slate-800"
              }`}
            >
              <Icon size={18} />
            </button>
          );
        })}
      </aside>
    );
  }

  const handleSelectSubAndMaybeClose = (fn: () => void) => {
    fn();
    if (onCloseDrawer) onCloseDrawer();
  };

  const renderSectionHeader = (
    id: ModuleSection,
    label: string,
    Icon: typeof BookOpen,
    badge?: string | number,
  ) => {
    const active = section === id;
    return (
      <button
        type="button"
        onClick={() => onSelectSection(id)}
        className={`w-full px-3 py-2.5 flex items-center justify-between gap-2 text-left transition cursor-pointer border-b border-slate-100 shrink-0 ${
          active
            ? "bg-orange-50/90 text-orange-800 font-bold"
            : "bg-white hover:bg-slate-50 text-slate-700 font-semibold"
        }`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <span
            className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
              active ? "bg-orange-500 text-white shadow-xs" : "bg-slate-100 text-slate-500"
            }`}
          >
            <Icon size={15} />
          </span>
          <span className="text-[13px] truncate">{label}</span>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          {badge !== undefined && (
            <span
              className={`px-1.5 py-0.5 rounded-full text-[10.5px] font-bold ${
                active ? "bg-orange-100 text-orange-700" : "bg-slate-100 text-slate-500"
              }`}
            >
              {badge}
            </span>
          )}
          {active ? (
            <ChevronDown size={15} className="text-orange-600" />
          ) : (
            <ChevronRight size={15} className="text-slate-400" />
          )}
        </div>
      </button>
    );
  };

  return (
    <aside className="w-full lg:w-[300px] xl:w-[320px] shrink-0 bg-white border-r border-slate-200/90 flex flex-col h-full min-h-0">
      {/* Thanh tiêu đề nhỏ đầu Sidebar */}
      <div className="px-3 py-2 border-b border-slate-100 flex items-center justify-between shrink-0 bg-slate-50/60">
        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
          Danh mục chính
        </span>
        {onCloseDrawer ? (
          <button
            type="button"
            onClick={onCloseDrawer}
            title="Đóng menu"
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200/70 cursor-pointer"
          >
            <X size={15} />
          </button>
        ) : (
          onToggleCollapse && (
            <button
              type="button"
              onClick={onToggleCollapse}
              title="Thu gọn thanh bên để xem rộng hơn"
              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold text-slate-500 hover:bg-slate-200/70 hover:text-slate-800 cursor-pointer"
            >
              <PanelLeftClose size={14} />
              <span>Thu gọn</span>
            </button>
          )
        )}
      </div>

      {/* 3 đầu mục lớn dạng Accordion — chỉ mục đang chọn xổ toàn bộ nội dung con */}
      <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
        {/* 1. SỔ GIÁO ÁN */}
        {renderSectionHeader("notebook", "Sổ giáo án", BookOpen, `${themes.length}`)}
        {section === "notebook" && (
          <div className="flex-1 flex flex-col min-h-0 overflow-hidden border-b border-slate-200/80">
            <AcademicYearSidebar
              embedded
              schoolYear={schoolYear}
              themes={themes}
              weeks={weeks}
              lessons={lessons}
              selection={selection}
              onSelect={onSelectNotebookTarget}
              onOpenCreateTheme={onOpenCreateTheme}
              onReorderTheme={onReorderTheme}
              onToggleSchedule={onToggleSchedule}
              onCloseDrawer={onCloseDrawer}
            />
          </div>
        )}

        {/* 2. TRÒ CHƠI & SLIDE */}
        {renderSectionHeader("media", "Trò chơi & Slide", Gamepad2, mediaCounts.all)}
        {section === "media" && (
          <div className="flex-1 overflow-y-auto px-2.5 py-2 space-y-1 bg-slate-50/40 border-b border-slate-200/80">
            {(
              [
                ["all", "Tất cả tài nguyên", Layers, mediaCounts.all],
                ["game", "Trò chơi 12 chặng", Gamepad2, mediaCounts.game],
                ["slide_html", "Slide bài giảng 16:9", Presentation, mediaCounts.slide_html],
                ["worksheet", "Phiếu bài tập A4", FileSpreadsheet, mediaCounts.worksheet],
                ["uploaded_file", "Tệp tải lên", FileText, mediaCounts.uploaded_file],
              ] as const
            ).map(([id, label, Icon, count]) => {
              const active = mediaFilter === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => handleSelectSubAndMaybeClose(() => onSelectMediaFilter(id))}
                  className={`w-full px-3 py-2 rounded-xl text-xs font-semibold flex items-center justify-between gap-2 transition cursor-pointer ${
                    active
                      ? "bg-white text-orange-700 shadow-xs ring-1 ring-orange-200"
                      : "text-slate-600 hover:bg-white/80 hover:text-slate-900"
                  }`}
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <Icon size={14} className={active ? "text-orange-500" : "text-slate-400"} />
                    <span className="truncate">{label}</span>
                  </span>
                  <span
                    className={`px-1.5 py-0.5 rounded-full text-[10.5px] font-bold ${
                      active ? "bg-orange-100 text-orange-700" : "bg-slate-200/70 text-slate-500"
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {/* 3. QUẢN LÝ LỚP HỌC (ĐIỂM DANH & ĐÁNH GIÁ) */}
        {renderSectionHeader("classroom", "Quản lý lớp học", Users, activeStudentCount)}
        {section === "classroom" && (
          <div className="flex-1 overflow-y-auto px-2.5 py-2 space-y-1 bg-slate-50/40">
            {(
              [
                ["attendance", "Điểm danh ngày", CheckCircle2],
                ["monthly", "Công ăn tháng", CalendarDays],
                ["health", "Cân đo sức khỏe", Activity],
                ["assessments", "Đánh giá trẻ", ClipboardCheck],
                ["roster", `Danh sách lớp (${activeStudentCount})`, Users],
              ] as const
            ).map(([id, label, Icon]) => {
              const active = classroomTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => handleSelectSubAndMaybeClose(() => onSelectClassroomTab(id))}
                  className={`w-full px-3 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 transition cursor-pointer ${
                    active
                      ? "bg-white text-orange-700 shadow-xs ring-1 ring-orange-200"
                      : "text-slate-600 hover:bg-white/80 hover:text-slate-900"
                  }`}
                >
                  <Icon size={14} className={active ? "text-orange-500" : "text-slate-400"} />
                  <span className="truncate">{label}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </aside>
  );
};
