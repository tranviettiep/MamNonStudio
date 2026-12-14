import React, { lazy, Suspense, useCallback, useEffect, useMemo, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import {
  BookOpen,
  Download,
  Gamepad2,
  Loader2,
  Menu,
  RefreshCw,
  Sparkles,
  Users,
} from "lucide-react";
import {
  DEFAULT_CLASS_PROFILE,
  type AiRequestMode,
  type AttendanceRecord,
  type ClassProfile,
  type DayPlan,
  type HealthCheckRound,
  type HealthMeasurement,
  type LessonPlan,
  type MonthlyMealCalendar,
  type SchoolYear,
  type Student,
  type StudentAssessment,
  type TeachingAsset,
  type ThemePlan,
  type WeekPlan,
} from "@mamnonstudio/shared";
import type { LessonConfig } from "@mamnonstudio/game-engine";
import type { SelectionTarget } from "./components/AcademicYearSidebar";
import { AiRequestModal, type AiRequestDraft } from "./components/AiRequestModal";
import {
  AppSidebar,
  type ClassroomTab,
  type MediaFilter,
  type ModuleSection,
} from "./components/AppSidebar";
import { AuthGate } from "./components/AuthGate";
import { ClassroomHub } from "./components/ClassroomHub";
import { CreateThemeModal } from "./components/CreateThemeModal";
import { DayDetailPanel } from "./components/DayDetailPanel";
import { InstallPwaModal } from "./components/InstallPwaModal";
import { LessonDetailPanel } from "./components/LessonDetailPanel";
import { SchoolYearSettingsPage } from "./components/SchoolYearSettingsPage";
import { SlidePresenterModal } from "./components/SlidePresenterModal";
import { TeachingAssetsHub } from "./components/TeachingAssetsHub";
import { ThemeDetailPanel } from "./components/ThemeDetailPanel";
import { WeekDetailPanel } from "./components/WeekDetailPanel";
import { WorksheetViewerModal } from "./components/WorksheetViewerModal";
import {
  createLessonForDay,
  createTheme,
  deleteTheme,
  enqueueAiRequest,
  loadWorkspace,
  reorderScheduledTheme,
  saveDayPlan,
  saveLesson,
  saveProfile,
  saveSchoolYearAndRecalculate,
  saveTheme,
  saveWeek,
  seedStandard35WeekYear,
  toggleThemeScheduled,
} from "./lib/api";
import {
  createTeachingAsset,
  deleteTeachingAsset,
  loadTeachingAssets,
  updateTeachingAsset,
  uploadTeachingFile,
} from "./lib/assets-api";
import {
  addStudentsBulk,
  deleteAssessment,
  deleteHealthCheckRound,
  deleteStudent,
  importClassroomExcelData,
  loadClassroomData,
  saveAssessment,
  saveDailyAttendanceAndSyncDiary,
  saveHealthCheckRound,
  saveHealthMeasurementsBulk,
  saveMonthlyMealCalendar,
  saveStudent,
  saveThemeGoalBulkRating,
  upsertAttendanceBulk,
} from "./lib/classroom-api";
import { studioPwa, type PwaState } from "./lib/pwa";
import { supabase } from "./lib/supabase";

const LazyMamNonGamePlayer = lazy(() =>
  import("@mamnonstudio/game-engine").then((m) => ({ default: m.MamNonGamePlayer })),
);

export const App: React.FC = () => {
  const [session, setSession] = useState<Session | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const [profile, setProfile] = useState<ClassProfile>(DEFAULT_CLASS_PROFILE);
  const [schoolYear, setSchoolYear] = useState<SchoolYear | null>(null);
  const [themes, setThemes] = useState<ThemePlan[]>([]);
  const [weeks, setWeeks] = useState<WeekPlan[]>([]);
  const [lessons, setLessons] = useState<LessonPlan[]>([]);
  const [assets, setAssets] = useState<TeachingAsset[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [attendanceRecords, setAttendanceRecords] = useState<AttendanceRecord[]>([]);
  const [assessments, setAssessments] = useState<StudentAssessment[]>([]);
  const [monthlyMealCalendars, setMonthlyMealCalendars] = useState<MonthlyMealCalendar[]>([]);
  const [healthRounds, setHealthRounds] = useState<HealthCheckRound[]>([]);
  const [healthMeasurements, setHealthMeasurements] = useState<HealthMeasurement[]>([]);

  const [activeGameAsset, setActiveGameAsset] = useState<TeachingAsset | null>(null);
  const [activeSlideAsset, setActiveSlideAsset] = useState<TeachingAsset | null>(null);
  const [activeWorksheetAsset, setActiveWorksheetAsset] = useState<TeachingAsset | null>(null);
  const [aiDraft, setAiDraft] = useState<AiRequestDraft | null>(null);

  const [loading, setLoading] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [section, setSection] = useState<ModuleSection>("notebook");
  const [mediaFilter, setMediaFilter] = useState<MediaFilter>("all");
  const [classroomTab, setClassroomTab] = useState<ClassroomTab>("attendance");
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [selection, setSelection] = useState<SelectionTarget | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const [createThemeScheduled, setCreateThemeScheduled] = useState<boolean | null>(null);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [installModalOpen, setInstallModalOpen] = useState(false);
  const [pwaState, setPwaState] = useState<PwaState>(() => studioPwa.getState());

  useEffect(() => studioPwa.subscribe(setPwaState), []);

  const handleInstallClick = async () => {
    if (pwaState.canNativeInstall && !pwaState.isStandalone) {
      const outcome = await studioPwa.promptNativeInstall();
      if (outcome === "accepted") {
        showToast("Đã cài đặt MamNonStudio lên thiết bị!");
        return;
      }
      if (outcome === "dismissed") return;
    }
    setInstallModalOpen(true);
  };

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 3500);
  }, []);

  // Auth lifecycle
  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setAuthReady(true);
    });
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
    });
    return () => subscription.unsubscribe();
  }, []);

  const userId = session?.user?.id;

  const refreshWorkspace = useCallback(async () => {
    if (!userId) return;
    setLoading(true);
    try {
      const [data, loadedAssets, classroom] = await Promise.all([
        loadWorkspace(userId),
        loadTeachingAssets(userId),
        loadClassroomData(userId),
      ]);
      setProfile(data.profile);
      setSchoolYear(data.schoolYear);
      setThemes(data.themes);
      setWeeks(data.weeks);
      setLessons(data.lessons);
      setAssets(loadedAssets);
      setStudents(classroom.students);
      setAttendanceRecords(classroom.attendanceRecords);
      setAssessments(classroom.assessments);
      setMonthlyMealCalendars(classroom.monthlyMealCalendars);
      setHealthRounds(classroom.healthRounds);
      setHealthMeasurements(classroom.healthMeasurements);
      setSelection((prev) => {
        if (prev) return prev;
        const firstTheme = data.themes.find((t) => t.orderIndex !== null) ?? data.themes[0];
        return firstTheme ? { kind: "theme", themeId: firstTheme.id } : null;
      });
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Không tải được dữ liệu sổ tay.");
    } finally {
      setLoading(false);
    }
  }, [userId, showToast]);

  useEffect(() => {
    if (userId) {
      void refreshWorkspace();
    }
  }, [userId, refreshWorkspace]);

  // Supabase Realtime: tự cập nhật khi Antigravity MCP Server ghi dữ liệu mới
  useEffect(() => {
    if (!userId) return;
    const channel = supabase
      .channel(`mamnon-sync-${userId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "themes" }, () => {
        void refreshWorkspace();
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "weeks" }, () => {
        void refreshWorkspace();
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "day_plans" }, () => {
        void refreshWorkspace();
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "lessons" }, () => {
        void refreshWorkspace();
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "teaching_assets" }, () => {
        void refreshWorkspace();
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "students" }, () => {
        void refreshWorkspace();
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "attendance_records" }, () => {
        void refreshWorkspace();
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "student_assessments" }, () => {
        void refreshWorkspace();
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "monthly_meal_calendars" }, () => {
        void refreshWorkspace();
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "health_check_rounds" }, () => {
        void refreshWorkspace();
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "health_measurements" }, () => {
        void refreshWorkspace();
      })
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [userId, refreshWorkspace]);

  const lessonsById = useMemo(
    () => Object.fromEntries(lessons.map((l) => [l.id, l])),
    [lessons],
  );

  const selectedTheme = useMemo(
    () => (selection?.kind === "theme" ? themes.find((t) => t.id === selection.themeId) ?? null : null),
    [selection, themes],
  );

  const selectedWeek = useMemo(() => {
    if (!selection) return null;
    if (selection.kind === "week" || selection.kind === "day") {
      return weeks.find((w) => w.id === selection.weekId) ?? null;
    }
    if (selection.kind === "lesson") {
      if (selection.weekId) {
        const byId = weeks.find((w) => w.id === selection.weekId);
        if (byId) return byId;
      }
      return (
        weeks.find((w) =>
          w.days.some((d) => d.learningActivity.lessonId === selection.lessonId),
        ) ?? null
      );
    }
    return null;
  }, [selection, weeks]);

  const selectedDay = useMemo(() => {
    if (!selectedWeek || !selection) return null;
    if (selection.kind === "day") {
      return selectedWeek.days.find((d) => d.id === selection.dayId) ?? null;
    }
    if (selection.kind === "lesson") {
      if (selection.dayId) {
        const byId = selectedWeek.days.find((d) => d.id === selection.dayId);
        if (byId) return byId;
      }
      return (
        selectedWeek.days.find((d) => d.learningActivity.lessonId === selection.lessonId) ?? null
      );
    }
    return null;
  }, [selection, selectedWeek]);

  const selectedLesson = useMemo(() => {
    if (selection?.kind !== "lesson") return null;
    return lessons.find((l) => l.id === selection.lessonId) ?? null;
  }, [selection, lessons]);

  const handleSaveLesson = async (updated: LessonPlan) => {
    if (!userId) return;
    await saveLesson(userId, updated);
    await refreshWorkspace();
    showToast("Đã lưu Giáo án chi tiết.");
  };

  const handleRequestAiRevise = (l: LessonPlan) => {
    setAiDraft({
      mode: "revise_lesson",
      title: l.topic,
      contextLabel: [l.domain, l.themeName, l.branchName].filter(Boolean).join(" • "),
      targetLessonId: l.id,
      targetDayId: l.dayId,
      payload: {
        topic: l.topic,
        themeName: l.themeName,
        branchName: l.branchName,
        domain: l.domain,
        date: l.date,
      },
      toastMessage: "Đã gửi yêu cầu nâng cấp giáo án sang AI!",
    });
  };

  const handleRequestAiAsset = (l: LessonPlan, mode: AiRequestMode) => {
    const label =
      mode === "create_game"
        ? "Trò chơi 12 chặng"
        : mode === "create_slide"
          ? "Slide 16:9"
          : "Phiếu bài tập A4";
    setAiDraft({
      mode,
      title: l.topic,
      contextLabel: `${label} • ${[l.themeName, l.branchName].filter(Boolean).join(" — ")}`,
      targetLessonId: l.id,
      targetDayId: l.dayId,
      payload: {
        topic: l.topic,
        themeName: l.themeName,
        branchName: l.branchName,
        domain: l.domain,
      },
      toastMessage: `Đã gửi yêu cầu sinh ${label} cho bài "${l.topic}" sang AI!`,
    });
  };

  const handleUploadLessonFile = async (file: File, lessonId: string) => {
    if (!userId) return;
    await uploadTeachingFile({ userId, file, lessonId });
    await refreshWorkspace();
    showToast(`Đã tải lên tệp "${file.name}" gắn vào bài dạy!`);
  };

  const activeStudentCount = useMemo(
    () => students.filter((s) => s.isActive).length,
    [students],
  );

  if (!authReady) {
    return (
      <div className="h-[100dvh] flex items-center justify-center bg-slate-50 text-slate-400">
        <Loader2 size={24} className="animate-spin" />
      </div>
    );
  }

  if (!session || !userId) {
    return (
      <>
        <AuthGate
          showInstallButton={!pwaState.isStandalone}
          onOpenInstall={() => void handleInstallClick()}
        />
        {installModalOpen && (
          <InstallPwaModal
            pwaState={pwaState}
            onClose={() => setInstallModalOpen(false)}
            onInstalled={() => showToast("Đã cài đặt MamNonStudio lên thiết bị!")}
          />
        )}
      </>
    );
  }

  const handleSeedStandardYear = async () => {
    setSeeding(true);
    try {
      await seedStandard35WeekYear(userId, profile);
      await refreshWorkspace();
      showToast("Đã khởi tạo trọn khung 11 chủ đề chuẩn năm học (35 tuần)!");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Không thể khởi tạo khung 35 tuần.");
    } finally {
      setSeeding(false);
    }
  };

  return (
    <div className="h-[100dvh] flex flex-col bg-slate-50 overflow-hidden safe-top">
      {/* Topbar gọn sạch: Brand & Tên lớp bên trái, thao tác hệ thống bên phải */}
      <header className="h-14 shrink-0 bg-white border-b border-slate-200/90 px-3 sm:px-4 flex items-center justify-between gap-2 sm:gap-3">
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          <button
            type="button"
            onClick={() => setMobileSidebarOpen(true)}
            className="lg:hidden inline-flex items-center gap-1.5 px-2.5 py-2 rounded-xl bg-orange-50 text-orange-700 hover:bg-orange-100 text-xs font-bold shrink-0 cursor-pointer"
            aria-label="Mở danh mục điều hướng"
          >
            <Menu size={16} />
            <span className="hidden xs:inline">Danh mục</span>
          </button>

          <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-orange-500 to-amber-500 text-white flex items-center justify-center shadow-xs shrink-0">
            <BookOpen size={17} />
          </div>
          <div className="min-w-0">
            <div className="text-sm font-bold text-slate-900 leading-tight truncate">
              MamNonStudio
            </div>
            <div className="text-[11px] text-slate-500 truncate hidden sm:block">
              {profile.className} • {profile.schoolName}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
          {!pwaState.isStandalone && (
            <button
              type="button"
              onClick={() => void handleInstallClick()}
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-xs font-semibold shadow-xs transition cursor-pointer"
              title="Cài đặt App MamNonStudio lên điện thoại / máy tính"
            >
              <Download size={14} />
              <span>Cài App</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => void refreshWorkspace()}
            title="Đồng bộ dữ liệu mới nhất"
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-slate-500 hover:bg-slate-100 hover:text-slate-800 text-xs font-semibold cursor-pointer"
          >
            <RefreshCw size={15} className={loading ? "animate-spin text-orange-500" : ""} />
            <span className="hidden sm:inline">Đồng bộ</span>
          </button>
        </div>
      </header>

      {/* Thông báo nhanh */}
      {toast && (
        <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-2xl bg-slate-900 text-white text-xs font-medium shadow-lg">
          {toast}
        </div>
      )}

      {/* Khung chính thống nhất: Sidebar trái cố định + Vùng nội dung full-width bên phải */}
      <div className="flex-1 flex min-h-0 overflow-hidden relative">
        {/* Sidebar trái trên Desktop (>= 1024px) */}
        <div className="hidden lg:flex h-full shrink-0">
          <AppSidebar
            section={section}
            onSelectSection={setSection}
            mediaFilter={mediaFilter}
            onSelectMediaFilter={(filter) => {
              setMediaFilter(filter);
              setSection("media");
            }}
            classroomTab={classroomTab}
            onSelectClassroomTab={(tab) => {
              setClassroomTab(tab);
              setSection("classroom");
            }}
            collapsed={sidebarCollapsed}
            onToggleCollapse={() => setSidebarCollapsed((v) => !v)}
            schoolYear={schoolYear}
            themes={themes}
            weeks={weeks}
            lessons={lessons}
            assets={assets}
            activeStudentCount={activeStudentCount}
            selection={selection}
            onSelectNotebookTarget={(target) => {
              setSelection(target);
              setSection("notebook");
            }}
            onOpenCreateTheme={(scheduled) => setCreateThemeScheduled(scheduled)}
            onReorderTheme={async (themeId, dir) => {
              await reorderScheduledTheme(userId, themeId, dir, schoolYear, themes, weeks);
              await refreshWorkspace();
              showToast("Đã cập nhật thứ tự và tự tính lại lịch tuần.");
            }}
            onToggleSchedule={async (t, schedule) => {
              await toggleThemeScheduled(userId, t, schedule, schoolYear, themes, weeks);
              await refreshWorkspace();
              showToast(
                schedule
                  ? `Đã xếp "${t.themeName}" vào lịch 35 tuần.`
                  : `Đã chuyển "${t.themeName}" vào mục chưa xếp lịch.`,
              );
            }}
            teacherName={profile.teacherName}
            userEmail={session.user.email}
            onOpenSettings={() => setSection("settings")}
            onSignOut={() => void supabase.auth.signOut()}
          />
        </div>

        {/* Ngăn kéo trượt Sidebar chung trên Điện thoại / Tablet (< 1024px) */}
        {mobileSidebarOpen && (
          <div className="fixed inset-0 z-40 lg:hidden flex">
            <div
              className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs"
              onClick={() => setMobileSidebarOpen(false)}
            />
            <div className="relative z-10 w-[86vw] max-w-[340px] h-full bg-white shadow-2xl flex">
              <AppSidebar
                section={section}
                onSelectSection={setSection}
                mediaFilter={mediaFilter}
                onSelectMediaFilter={(filter) => {
                  setMediaFilter(filter);
                  setSection("media");
                }}
                classroomTab={classroomTab}
                onSelectClassroomTab={(tab) => {
                  setClassroomTab(tab);
                  setSection("classroom");
                }}
                onCloseDrawer={() => setMobileSidebarOpen(false)}
                schoolYear={schoolYear}
                themes={themes}
                weeks={weeks}
                lessons={lessons}
                assets={assets}
                activeStudentCount={activeStudentCount}
                selection={selection}
                onSelectNotebookTarget={(target) => {
                  setSelection(target);
                  setSection("notebook");
                }}
                onOpenCreateTheme={(scheduled) => {
                  setMobileSidebarOpen(false);
                  setCreateThemeScheduled(scheduled);
                }}
                onReorderTheme={async (themeId, dir) => {
                  await reorderScheduledTheme(userId, themeId, dir, schoolYear, themes, weeks);
                  await refreshWorkspace();
                  showToast("Đã cập nhật thứ tự và tự tính lại lịch tuần.");
                }}
                onToggleSchedule={async (t, schedule) => {
                  await toggleThemeScheduled(userId, t, schedule, schoolYear, themes, weeks);
                  await refreshWorkspace();
                  showToast(
                    schedule
                      ? `Đã xếp "${t.themeName}" vào lịch 35 tuần.`
                      : `Đã chuyển "${t.themeName}" vào mục chưa xếp lịch.`,
                  );
                }}
                teacherName={profile.teacherName}
                userEmail={session.user.email}
                onOpenSettings={() => setSection("settings")}
                onSignOut={() => void supabase.auth.signOut()}
              />
            </div>
          </div>
        )}

        {/* Vùng làm việc chính bên phải (full-width đồng nhất ở mọi phân hệ) */}
        {section === "notebook" ? (
          <main className="flex-1 min-w-0 overflow-y-auto p-3.5 sm:p-6">
            {themes.length === 0 && !loading ? (
              <div className="max-w-xl mx-auto mt-12 bg-white rounded-3xl border border-slate-200/90 p-8 text-center space-y-4 shadow-sm">
                <div className="w-14 h-14 mx-auto rounded-2xl bg-orange-100 text-orange-600 flex items-center justify-center">
                  <Sparkles size={28} />
                </div>
                <h2 className="text-xl font-bold text-slate-900">
                  Chào mừng cô đến với Sổ tay 35 tuần!
                </h2>
                <p className="text-sm text-slate-500 leading-relaxed">
                  Bấm 1 chạm để khởi tạo sẵn khung <strong>11 chủ đề chuẩn năm học (35 tuần, từ tháng 9 đến hết tháng 5)</strong> theo đúng bố cục màu sắc trực quan ở bảng bên phải. Cô luôn có thể chỉnh ngày, đổi thứ tự hoặc thêm chủ đề soạn trước bất kỳ lúc nào.
                </p>
                <button
                  type="button"
                  disabled={seeding}
                  onClick={() => void handleSeedStandardYear()}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-orange-500 hover:bg-orange-600 disabled:opacity-60 text-white text-sm font-bold shadow-md shadow-orange-200 cursor-pointer"
                >
                  {seeding ? <Loader2 size={16} className="animate-spin" /> : <Sparkles size={16} />}
                  {seeding ? "Đang tạo 11 chủ đề & 35 tuần..." : "Khởi tạo khung 35 tuần chuẩn năm học"}
                </button>
              </div>
            ) : selectedTheme ? (
              <ThemeDetailPanel
                theme={selectedTheme}
                weeks={weeks.filter((w) => w.themeId === selectedTheme.id)}
                lessonsById={lessonsById}
                profile={profile}
                onSave={async (updated) => {
                  await saveTheme(userId, updated);
                  await refreshWorkspace();
                  showToast("Đã lưu Kế hoạch chủ đề.");
                }}
                onDelete={async (id) => {
                  await deleteTheme(userId, id, schoolYear, themes, weeks);
                  setSelection(null);
                  await refreshWorkspace();
                  showToast("Đã xóa chủ đề và cập nhật lại lịch năm học.");
                }}
                onToggleSchedule={async (t, schedule) => {
                  await toggleThemeScheduled(userId, t, schedule, schoolYear, themes, weeks);
                  await refreshWorkspace();
                  showToast(schedule ? "Đã đưa chủ đề vào lịch 35 tuần." : "Đã chuyển chủ đề sang kho chưa xếp lịch.");
                }}
                onSelectWeek={(weekId) =>
                  setSelection({ kind: "week", themeId: selectedTheme.id, weekId })
                }
                onRequestAi={async (t) => {
                  setAiDraft({
                    mode: "create_theme",
                    title: `${t.themeName} (${t.weekCount} tuần)`,
                    contextLabel: `Kế hoạch chủ đề • Độ tuổi ${t.ageGroup || profile.ageGroup}`,
                    targetThemeId: t.id,
                    payload: { themeName: t.themeName, weekCount: t.weekCount },
                    toastMessage: "Đã gửi yêu cầu soạn chủ đề sang AI!",
                  });
                }}
              />
            ) : selectedWeek && selection?.kind === "week" ? (
              <WeekDetailPanel
                week={selectedWeek}
                lessonsById={lessonsById}
                profile={profile}
                onSave={async (updated) => {
                  await saveWeek(userId, updated);
                  await refreshWorkspace();
                  showToast("Đã lưu Kế hoạch tuần.");
                }}
                onSelectDay={(dayId) =>
                  setSelection({
                    kind: "day",
                    themeId: selectedWeek.themeId,
                    weekId: selectedWeek.id,
                    dayId,
                  })
                }
                onSelectLesson={(lessonId, dayId) =>
                  setSelection({ kind: "lesson", lessonId, weekId: selectedWeek.id, dayId })
                }
                onRequestAi={async (w) => {
                  setAiDraft({
                    mode: "create_week",
                    title: `Tuần ${w.weekNumber}: ${w.branchName}`,
                    contextLabel: `Chủ đề: ${w.themeName}`,
                    targetWeekId: w.id,
                    payload: {
                      themeName: w.themeName,
                      branchName: w.branchName,
                      weekNumber: w.weekNumber,
                    },
                    toastMessage: "Đã gửi yêu cầu soạn Kế hoạch tuần sang AI!",
                  });
                }}
              />
            ) : selectedWeek &&
              selectedDay &&
              (selection?.kind === "day" || selection?.kind === "lesson") ? (
              (() => {
                const resolvedLesson =
                  (selectedDay.learningActivity.lessonId
                    ? lessonsById[selectedDay.learningActivity.lessonId] ?? null
                    : null) ?? selectedLesson;
                const dayLessonAssets = resolvedLesson
                  ? assets.filter((a) => a.lessonId === resolvedLesson.id)
                  : [];
                return (
                  <DayDetailPanel
                    week={selectedWeek}
                    day={selectedDay}
                    linkedLesson={resolvedLesson}
                    lessonAssets={dayLessonAssets}
                    profile={profile}
                    onSaveDay={async (updatedDay: DayPlan) => {
                      await saveDayPlan(userId, updatedDay);
                      await refreshWorkspace();
                      showToast("Đã lưu Kế hoạch ngày.");
                    }}
                    onCreateLesson={async (w, d) => {
                      const created = await createLessonForDay(userId, w, d, profile);
                      await refreshWorkspace();
                      setSelection({
                        kind: "day",
                        themeId: w.themeId,
                        weekId: w.id,
                        dayId: d.id,
                      });
                      showToast(`Đã tạo Giáo án chi tiết "${created.topic}".`);
                    }}
                    onRequestAiLesson={async (w, d) => {
                      const existingLessonId = d.learningActivity.lessonId || undefined;
                      setAiDraft({
                        mode: existingLessonId ? "revise_lesson" : "create_lesson",
                        title:
                          d.learningActivity.topic || d.learningActivity.domain || "Hoạt động học",
                        contextLabel: `${w.themeName} — ${w.branchName}${d.date ? ` • ${d.date}` : ""}`,
                        targetWeekId: w.id,
                        targetDayId: d.id,
                        targetLessonId: existingLessonId,
                        payload: {
                          themeName: w.themeName,
                          branchName: w.branchName,
                          domain: d.learningActivity.domain,
                          topic: d.learningActivity.topic,
                          date: d.date,
                        },
                        toastMessage: existingLessonId
                          ? "Đã gửi yêu cầu nâng cấp Giáo án chi tiết sang AI!"
                          : "Đã gửi yêu cầu soạn Giáo án chi tiết sang AI!",
                      });
                    }}
                    onSaveLesson={handleSaveLesson}
                    onRequestAiRevise={handleRequestAiRevise}
                    onRequestAiAsset={handleRequestAiAsset}
                    onUploadFile={handleUploadLessonFile}
                    onLaunchGame={(a) => setActiveGameAsset(a)}
                    onLaunchSlide={(a) => setActiveSlideAsset(a)}
                    onLaunchWorksheet={(a) => setActiveWorksheetAsset(a)}
                  />
                );
              })()
            ) : selectedLesson ? (
              <LessonDetailPanel
                lesson={selectedLesson}
                profile={profile}
                assets={assets.filter((a) => a.lessonId === selectedLesson.id)}
                onSave={handleSaveLesson}
                onRequestAiRevise={handleRequestAiRevise}
                onRequestAiAsset={handleRequestAiAsset}
                onUploadFile={handleUploadLessonFile}
                onLaunchGame={(a) => setActiveGameAsset(a)}
                onLaunchSlide={(a) => setActiveSlideAsset(a)}
                onLaunchWorksheet={(a) => setActiveWorksheetAsset(a)}
              />
            ) : (
              <div className="h-full flex items-center justify-center text-sm text-slate-400">
                Chọn một Chủ đề, Tuần hoặc Ngày ở danh mục bên trái để bắt đầu làm việc.
              </div>
            )}
          </main>
        ) : section === "media" ? (
          <main className="flex-1 min-w-0 overflow-y-auto">
            <TeachingAssetsHub
              profile={profile}
              assets={assets}
              lessons={lessons}
              filter={mediaFilter}
              onFilterChange={setMediaFilter}
              showInlineFilter={sidebarCollapsed}
              onCreateAsset={async (params) => {
                const created = await createTeachingAsset({ userId, ...params });
                await refreshWorkspace();
                showToast(`Đã tạo học liệu "${created.title}".`);
                return created;
              }}
              onUploadFile={async (file, lessonId) => {
                await uploadTeachingFile({ userId, file, lessonId });
                await refreshWorkspace();
                showToast(`Đã tải lên tệp "${file.name}".`);
              }}
              onDeleteAsset={async (asset) => {
                await deleteTeachingAsset(userId, asset);
                await refreshWorkspace();
                showToast(`Đã xóa học liệu "${asset.title}".`);
              }}
              onLaunchGame={(a) => setActiveGameAsset(a)}
              onLaunchSlide={(a) => setActiveSlideAsset(a)}
              onLaunchWorksheet={(a) => setActiveWorksheetAsset(a)}
            />
          </main>
        ) : section === "classroom" ? (
          <main className="flex-1 min-w-0 overflow-y-auto">
            <ClassroomHub
              profile={profile}
              schoolYear={schoolYear}
              themes={themes}
              weeks={weeks}
              students={students}
              attendanceRecords={attendanceRecords}
              assessments={assessments}
              monthlyMealCalendars={monthlyMealCalendars}
              healthRounds={healthRounds}
              healthMeasurements={healthMeasurements}
              activeTab={classroomTab}
              onTabChange={setClassroomTab}
              showInlineTabs={sidebarCollapsed}
            onAddStudentsBulk={async (rawLines) => {
              const count = await addStudentsBulk(
                userId,
                schoolYear?.id ?? null,
                rawLines,
                students.length + 1,
              );
              await refreshWorkspace();
              showToast(`Đã thêm ${count} trẻ vào danh sách lớp!`);
            }}
            onSaveStudent={async (student) => {
              await saveStudent(userId, student, schoolYear?.id ?? null);
              await refreshWorkspace();
              showToast(`Đã lưu thông tin bé "${student.fullName}".`);
            }}
            onDeleteStudent={async (studentId) => {
              await deleteStudent(userId, studentId);
              await refreshWorkspace();
              showToast("Đã xóa trẻ khỏi danh sách lớp.");
            }}
            onSaveDailyAttendance={async ({ attendanceDate, records, matchingDayPlan }) => {
              const res = await saveDailyAttendanceAndSyncDiary({
                userId,
                attendanceDate,
                students,
                records,
                matchingDayPlan,
              });
              await refreshWorkspace();
              showToast(
                res.syncedDayPlan
                  ? "Đã lưu điểm danh và tự động đổ Sĩ số/Vắng/Lý do sang mục VI. Nhật ký ngày!"
                  : "Đã lưu bảng điểm danh ngày!",
              );
            }}
            onToggleSingleAttendance={async (studentId, dateIso, nextStatus) => {
              await upsertAttendanceBulk({
                userId,
                entries: [{ studentId, attendanceDate: dateIso, status: nextStatus }],
              });
              await refreshWorkspace();
            }}
            onMarkWholeDayPresent={async (dateIso, studentIds) => {
              await upsertAttendanceBulk({
                userId,
                entries: studentIds.map((studentId) => ({
                  studentId,
                  attendanceDate: dateIso,
                  status: "present",
                })),
              });
              await refreshWorkspace();
              showToast(`Đã chấm cả lớp có mặt (1 công ăn) ngày ${dateIso}!`);
            }}
            onSaveExcludedDates={async (yearMonth, excludedDates) => {
              await saveMonthlyMealCalendar({
                userId,
                schoolYearId: schoolYear?.id ?? null,
                yearMonth,
                excludedDates,
              });
              await refreshWorkspace();
              showToast("Đã cập nhật ngày nghỉ lễ / không ăn trong tháng.");
            }}
            onSaveHealthRound={async (round) => {
              const id = await saveHealthCheckRound({
                userId,
                schoolYearId: schoolYear?.id ?? null,
                round,
              });
              await refreshWorkspace();
              showToast(`Đã lưu thông tin đợt cân đo Lần ${round.roundNumber}.`);
              return id;
            }}
            onDeleteHealthRound={async (roundId) => {
              await deleteHealthCheckRound(userId, roundId);
              await refreshWorkspace();
              showToast("Đã xóa đợt cân đo.");
            }}
            onSaveHealthMeasurements={async (roundId, measurements) => {
              await saveHealthMeasurementsBulk({
                userId,
                roundId,
                measurements,
              });
              await refreshWorkspace();
              showToast("Đã lưu bảng kết quả cân đo sức khỏe!");
            }}
            onImportClassroomExcel={async (parsed) => {
              const res = await importClassroomExcelData({
                userId,
                schoolYearId: schoolYear?.id ?? null,
                existingStudents: students,
                parsed,
              });
              await refreshWorkspace();
              if (res.kind === "health_check") {
                showToast(
                  `Đã nhập file Cân đo: +${res.addedStudents} trẻ mới, cập nhật ${res.updatedStudents} trẻ, nạp ${res.importedRecords} kết quả cân đo!`,
                );
              } else {
                showToast(
                  `Đã nhập file Công ăn T${res.yearMonth}: +${res.addedStudents} trẻ mới, nạp ${res.importedRecords} lượt chấm công ăn!`,
                );
              }
            }}
            onSaveAssessment={async (params) => {
              await saveAssessment({ userId, ...params });
              await refreshWorkspace();
              showToast("Đã lưu đánh giá trẻ.");
            }}
            onMarkThemeGoalAllAchieved={async (params) => {
              await saveThemeGoalBulkRating({ userId, ...params, rating: "achieved" });
              await refreshWorkspace();
              showToast(
                `Đã chấm toàn bộ lớp "Đạt" cho mục tiêu ${params.mtCode || "đã chọn"}!`,
              );
            }}
            onDeleteAssessment={async (assessmentId) => {
              await deleteAssessment(userId, assessmentId);
              await refreshWorkspace();
              showToast("Đã xóa nhận xét.");
            }}
          />
          </main>
        ) : section === "settings" ? (
          <main className="flex-1 min-w-0 overflow-y-auto">
            <SchoolYearSettingsPage
              profile={profile}
              schoolYear={schoolYear}
              onSave={async (nextProfile, nextYear) => {
                await saveProfile(userId, nextProfile);
                if (nextYear) {
                  await saveSchoolYearAndRecalculate(userId, nextYear, themes, weeks);
                }
                await refreshWorkspace();
                showToast("Đã lưu thông tin lớp và tự động tính lại lịch 35 tuần!");
              }}
            />
          </main>
        ) : null}
      </div>

      {/* Trình chơi Trò chơi 12 chặng toàn màn hình (Code-split lazy load) */}
      {activeGameAsset && (activeGameAsset.payload.config as LessonConfig | undefined) && (
        <Suspense
          fallback={
            <div className="fixed inset-0 z-50 bg-sky-50 flex flex-col items-center justify-center gap-3 text-slate-600">
              <Loader2 size={32} className="animate-spin text-orange-500" />
              <div className="text-sm font-bold">Đang mở Sân chơi 12 chặng...</div>
            </div>
          }
        >
          <LazyMamNonGamePlayer
            initialLesson={activeGameAsset.payload.config as LessonConfig}
            onSaveLesson={async (updatedConfig) => {
              await updateTeachingAsset(userId, activeGameAsset.id, {
                title: `Trò chơi 12 chặng: ${updatedConfig.title}`,
                payload: { ...activeGameAsset.payload, config: updatedConfig },
              });
              await refreshWorkspace();
              showToast("Đã lưu thay đổi trò chơi lên Supabase!");
            }}
            onExit={() => setActiveGameAsset(null)}
          />
        </Suspense>
      )}

      {/* Trình chiếu Slide HTML 16:9 */}
      {activeSlideAsset && (
        <SlidePresenterModal
          asset={activeSlideAsset}
          onClose={() => setActiveSlideAsset(null)}
          onSaveHtml={async (id, html) => {
            await updateTeachingAsset(userId, id, {
              payload: { ...activeSlideAsset.payload, html },
            });
            await refreshWorkspace();
            showToast("Đã lưu nội dung Slide 16:9!");
          }}
        />
      )}

      {/* Trình xem & In Phiếu bài tập A4 */}
      {activeWorksheetAsset && (
        <WorksheetViewerModal
          asset={activeWorksheetAsset}
          onClose={() => setActiveWorksheetAsset(null)}
          onSaveHtml={async (id, html) => {
            await updateTeachingAsset(userId, id, {
              payload: { ...activeWorksheetAsset.payload, html },
            });
            await refreshWorkspace();
            showToast("Đã lưu Phiếu bài tập A4!");
          }}
        />
      )}

      {/* Thanh điều hướng đáy cho Điện thoại / Tablet (< 1024px) */}
      <nav className="lg:hidden shrink-0 bg-white border-t border-slate-200/90 grid grid-cols-3 safe-bottom">
        {(
          [
            ["notebook", "Sổ giáo án", BookOpen],
            ["media", "Trò chơi & Slide", Gamepad2],
            ["classroom", "Quản lý lớp", Users],
          ] as const
        ).map(([id, label, Icon]) => {
          const active = section === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => {
                setSection(id);
                setMobileSidebarOpen(false);
              }}
              className={`py-2.5 px-1 flex flex-col items-center justify-center gap-1 text-[11px] font-semibold transition cursor-pointer ${
                active ? "text-orange-600" : "text-slate-500"
              }`}
            >
              <Icon size={19} />
              <span className="truncate">{label}</span>
            </button>
          );
        })}
      </nav>

      {/* Modals */}
      {aiDraft && (
        <AiRequestModal
          draft={aiDraft}
          onClose={() => setAiDraft(null)}
          onConfirm={async (instruction) => {
            await enqueueAiRequest({
              userId,
              mode: aiDraft.mode,
              targetThemeId: aiDraft.targetThemeId,
              targetWeekId: aiDraft.targetWeekId,
              targetDayId: aiDraft.targetDayId,
              targetLessonId: aiDraft.targetLessonId,
              payload: {
                ...aiDraft.payload,
                ...(instruction ? { instruction } : {}),
              },
            });
            showToast(aiDraft.toastMessage);
          }}
        />
      )}

      {installModalOpen && (
        <InstallPwaModal
          pwaState={pwaState}
          onClose={() => setInstallModalOpen(false)}
          onInstalled={() => showToast("Đã cài đặt MamNonStudio lên thiết bị!")}
        />
      )}

      {createThemeScheduled !== null && (
        <CreateThemeModal
          defaultScheduled={createThemeScheduled}
          onClose={() => setCreateThemeScheduled(null)}
          onSubmit={async (form) => {
            const newId = await createTheme({
              userId,
              schoolYear,
              profile,
              ...form,
              existingThemes: themes,
              existingWeeks: weeks,
            });
            await refreshWorkspace();
            setSelection({ kind: "theme", themeId: newId });
            showToast(`Đã tạo chủ đề "${form.themeName}".`);
          }}
        />
      )}
    </div>
  );
};
