import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Activity,
  Cake,
  CalendarDays,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Download,
  FileSpreadsheet,
  FileText,
  Loader2,
  Pencil,
  Phone,
  Plus,
  Save,
  Trash2,
  Upload,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import {
  buildAttendanceCsv,
  buildRosterXlsxBlob,
  buildThemeAssessmentCsv,
  buildThemeAssessmentDocxBlob,
  formatShortVnDate,
  formatVietnameseDate,
  parseClassroomExcelBuffer,
  sanitizeVietnameseFileName,
  summarizeAttendanceForDiary,
  type AssessmentRating,
  type AttendanceRecord,
  type AttendanceStatus,
  type BmiStatus,
  type ClassProfile,
  type DayPlan,
  type HealthCheckRound,
  type HealthMeasurement,
  type HeightStatus,
  type MonthlyMealCalendar,
  type ParsedClassroomExcel,
  type SchoolYear,
  type Student,
  type StudentAssessment,
  type StudentGender,
  type ThemePlan,
  type WeekPlan,
  type WeightStatus,
} from "@mamnonstudio/shared";
import { downloadBlob } from "../lib/download";
import { HealthCheckPanel } from "./HealthCheckPanel";
import { MonthlyMealPanel } from "./MonthlyMealPanel";

interface ClassroomHubProps {
  profile: ClassProfile;
  schoolYear: SchoolYear | null;
  themes: ThemePlan[];
  weeks: WeekPlan[];
  students: Student[];
  attendanceRecords: AttendanceRecord[];
  assessments: StudentAssessment[];
  monthlyMealCalendars: MonthlyMealCalendar[];
  healthRounds: HealthCheckRound[];
  healthMeasurements: HealthMeasurement[];
  activeTab?: ClassroomTab;
  onTabChange?: (tab: ClassroomTab) => void;
  showInlineTabs?: boolean;
  onAddStudentsBulk: (rawLines: string) => Promise<void>;
  onSaveStudent: (student: Partial<Student> & { fullName: string }) => Promise<void>;
  onDeleteStudent: (studentId: string) => Promise<void>;
  onSaveDailyAttendance: (params: {
    attendanceDate: string;
    records: Array<{
      studentId: string;
      status: AttendanceStatus;
      reason: string;
      healthNote: string;
    }>;
    matchingDayPlan: DayPlan | null;
  }) => Promise<void>;
  onToggleSingleAttendance: (
    studentId: string,
    dateIso: string,
    nextStatus: AttendanceStatus,
  ) => Promise<void>;
  onMarkWholeDayPresent: (dateIso: string, studentIds: string[]) => Promise<void>;
  onSaveExcludedDates: (yearMonth: string, excludedDates: string[]) => Promise<void>;
  onSaveHealthRound: (
    round: Partial<HealthCheckRound> & { checkDate: string; roundNumber: number },
  ) => Promise<string>;
  onDeleteHealthRound: (roundId: string) => Promise<void>;
  onSaveHealthMeasurements: (
    roundId: string,
    measurements: Array<{
      studentId: string;
      weightKg: number | null;
      heightCm: number | null;
      weightStatus: WeightStatus;
      heightStatus: HeightStatus;
      bmiStatus: BmiStatus;
      manualOverride: boolean;
      note?: string;
    }>,
  ) => Promise<void>;
  onImportClassroomExcel: (parsed: ParsedClassroomExcel) => Promise<void>;
  onSaveAssessment: (params: {
    existingId?: string;
    studentId: string;
    assessmentType: "daily" | "theme";
    themeId?: string | null;
    dayPlanId?: string | null;
    assessmentDate?: string | null;
    goalId?: string;
    domain?: string;
    mtCode?: string;
    rating: AssessmentRating;
    comment?: string;
  }) => Promise<void>;
  onMarkThemeGoalAllAchieved: (params: {
    themeId: string;
    goalId: string;
    domain: string;
    mtCode: string;
    existingIds: string[];
    newStudentIds: string[];
  }) => Promise<void>;
  onDeleteAssessment: (assessmentId: string) => Promise<void>;
}

export type ClassroomTab = "attendance" | "monthly" | "health" | "assessments" | "roster";

const CLASSROOM_TAB_META: Record<ClassroomTab, { title: string; subtitle: string }> = {
  attendance: {
    title: "Điểm danh ngày",
    subtitle: "Chấm có mặt/vắng 1 chạm, tự đồng bộ sang mục VI. Nhật ký ngày và sổ công ăn tháng.",
  },
  monthly: {
    title: "Sổ Công ăn tháng",
    subtitle: "Tổng hợp ngày ăn chuẩn, công ăn thừa và báo ăn bếp từng ngày theo đúng mẫu Excel.",
  },
  health: {
    title: "Cân đo Sức khỏe & Đánh giá BMI",
    subtitle: "Theo dõi cân nặng, chiều cao, chỉ số BMI theo từng đợt và tự phân loại chuẩn WHO 2006/2007.",
  },
  assessments: {
    title: "Đánh giá trẻ",
    subtitle: "Ghi nhận xét cuối ngày và đánh giá mức độ đạt mục tiêu MT/CS theo từng chủ đề.",
  },
  roster: {
    title: "Danh sách lớp",
    subtitle: "Quản lý hồ sơ trẻ, ngày sinh, giới tính hoặc nhập nhanh hàng loạt từ file Excel.",
  },
};

interface DraftAttendanceRow {
  studentId: string;
  status: AttendanceStatus;
  reason: string;
  healthNote: string;
}

export const ClassroomHub: React.FC<ClassroomHubProps> = ({
  profile,
  schoolYear,
  themes,
  weeks,
  students,
  attendanceRecords,
  assessments,
  monthlyMealCalendars,
  healthRounds,
  healthMeasurements,
  activeTab: controlledTab,
  onTabChange,
  showInlineTabs = false,
  onAddStudentsBulk,
  onSaveStudent,
  onDeleteStudent,
  onSaveDailyAttendance,
  onToggleSingleAttendance,
  onMarkWholeDayPresent,
  onSaveExcludedDates,
  onSaveHealthRound,
  onDeleteHealthRound,
  onSaveHealthMeasurements,
  onImportClassroomExcel,
  onSaveAssessment,
  onMarkThemeGoalAllAchieved,
  onDeleteAssessment,
}) => {
  const [localTab, setLocalTab] = useState<ClassroomTab>("attendance");
  const tab = controlledTab ?? localTab;
  const setTab = (next: ClassroomTab) => {
    setLocalTab(next);
    onTabChange?.(next);
  };
  const activeStudents = useMemo(() => students.filter((s) => s.isActive), [students]);

  // All day plans indexed by ISO date for auto-syncing Attendance -> VI. Nhật ký ngày
  const dayPlanByDate = useMemo(() => {
    const map = new Map<string, { day: DayPlan; week: WeekPlan }>();
    for (const w of weeks) {
      for (const d of w.days) {
        if (d.date) map.set(d.date, { day: d, week: w });
      }
    }
    return map;
  }, [weeks]);

  const defaultDate = useMemo(() => {
    const today = new Date().toISOString().slice(0, 10);
    if (dayPlanByDate.has(today)) return today;
    const firstDated = weeks.flatMap((w) => w.days).find((d) => Boolean(d.date))?.date;
    return firstDated || today;
  }, [dayPlanByDate, weeks]);

  // === Tab 1: Attendance state ===
  const [selectedDate, setSelectedDate] = useState<string>(defaultDate);
  const [attendanceDraft, setAttendanceDraft] = useState<Record<string, DraftAttendanceRow>>({});
  const [savingAttendance, setSavingAttendance] = useState(false);

  const matchingDayEntry = dayPlanByDate.get(selectedDate) ?? null;

  useEffect(() => {
    const existingForDate = new Map(
      attendanceRecords
        .filter((r) => r.attendanceDate === selectedDate)
        .map((r) => [r.studentId, r]),
    );
    const next: Record<string, DraftAttendanceRow> = {};
    for (const st of activeStudents) {
      const rec = existingForDate.get(st.id);
      next[st.id] = {
        studentId: st.id,
        status: rec?.status ?? "present",
        reason: rec?.reason ?? "",
        healthNote: rec?.healthNote ?? "",
      };
    }
    setAttendanceDraft(next);
  }, [selectedDate, activeStudents, attendanceRecords]);

  const draftRecordList = useMemo(
    () =>
      activeStudents.map(
        (st) =>
          attendanceDraft[st.id] ?? {
            studentId: st.id,
            status: "present" as AttendanceStatus,
            reason: "",
            healthNote: "",
          },
      ),
    [activeStudents, attendanceDraft],
  );

  const liveSummary = useMemo(
    () =>
      summarizeAttendanceForDiary(
        activeStudents,
        draftRecordList.map((r, i) => ({
          id: String(i),
          attendanceDate: selectedDate,
          ...r,
        })),
      ),
    [activeStudents, draftRecordList, selectedDate],
  );

  const updateRow = (studentId: string, patch: Partial<DraftAttendanceRow>) => {
    setAttendanceDraft((prev) => ({
      ...prev,
      [studentId]: {
        ...(prev[studentId] ?? { studentId, status: "present", reason: "", healthNote: "" }),
        ...patch,
      },
    }));
  };

  const handleSaveAttendance = async () => {
    setSavingAttendance(true);
    try {
      await onSaveDailyAttendance({
        attendanceDate: selectedDate,
        records: draftRecordList,
        matchingDayPlan: matchingDayEntry?.day ?? null,
      });
    } finally {
      setSavingAttendance(false);
    }
  };

  const handleExportAttendanceCsv = () => {
    const csv = buildAttendanceCsv(
      selectedDate,
      activeStudents,
      draftRecordList.map((r, i) => ({ id: String(i), attendanceDate: selectedDate, ...r })),
    );
    downloadBlob(
      new Blob([csv], { type: "text/csv;charset=utf-8" }),
      `DiemDanh_${selectedDate}_${sanitizeVietnameseFileName(profile.className)}.csv`,
    );
  };

  // === Tab 2: Assessments state ===
  const [assessMode, setAssessMode] = useState<"theme" | "daily">("theme");
  const [selectedThemeId, setSelectedThemeId] = useState<string>(() => themes[0]?.id ?? "");
  const selectedTheme = useMemo(
    () => themes.find((t) => t.id === selectedThemeId) ?? themes[0] ?? null,
    [themes, selectedThemeId],
  );

  const [dailyStudentId, setDailyStudentId] = useState<string>("");
  const [dailyRating, setDailyRating] = useState<AssessmentRating>("achieved");
  const [dailyComment, setDailyComment] = useState("");
  const [exportingWord, setExportingWord] = useState(false);
  const [bulkGoalId, setBulkGoalId] = useState<string | null>(null);

  const themeGoals = useMemo(
    () =>
      (selectedTheme?.goals ?? []).filter((g) => g.mtCode.trim() || g.objective.trim() || g.domain.trim()),
    [selectedTheme],
  );

  const themeAssessmentsMap = useMemo(() => {
    const map = new Map<string, StudentAssessment>();
    for (const a of assessments) {
      if (a.assessmentType === "theme" && a.themeId === selectedTheme?.id) {
        map.set(`${a.studentId}__${a.goalId}`, a);
      }
    }
    return map;
  }, [assessments, selectedTheme?.id]);

  const dailyAssessmentsForDate = useMemo(
    () =>
      assessments.filter(
        (a) => a.assessmentType === "daily" && a.assessmentDate === selectedDate,
      ),
    [assessments, selectedDate],
  );

  const cycleThemeRating = async (student: Student, goal: ThemePlan["goals"][number]) => {
    if (!selectedTheme) return;
    const existing = themeAssessmentsMap.get(`${student.id}__${goal.id}`);
    const order: AssessmentRating[] = ["achieved", "in_progress", "needs_support"];
    const nextRating = existing
      ? order[(order.indexOf(existing.rating) + 1) % order.length]
      : "achieved";
    await onSaveAssessment({
      existingId: existing?.id,
      studentId: student.id,
      assessmentType: "theme",
      themeId: selectedTheme.id,
      goalId: goal.id,
      domain: goal.domain,
      mtCode: goal.mtCode,
      rating: nextRating,
      comment: existing?.comment ?? "",
    });
  };

  const handleMarkGoalColumnAllAchieved = async (goal: ThemePlan["goals"][number]) => {
    if (!selectedTheme || bulkGoalId) return;
    const existingIds: string[] = [];
    const newStudentIds: string[] = [];
    for (const st of activeStudents) {
      const existing = themeAssessmentsMap.get(`${st.id}__${goal.id}`);
      if (!existing) {
        newStudentIds.push(st.id);
      } else if (existing.rating !== "achieved") {
        existingIds.push(existing.id);
      }
    }
    if (existingIds.length === 0 && newStudentIds.length === 0) return;
    setBulkGoalId(goal.id);
    try {
      await onMarkThemeGoalAllAchieved({
        themeId: selectedTheme.id,
        goalId: goal.id,
        domain: goal.domain,
        mtCode: goal.mtCode,
        existingIds,
        newStudentIds,
      });
    } finally {
      setBulkGoalId(null);
    }
  };

  // === Tab 3: Roster state ===
  const [bulkText, setBulkText] = useState("");
  const [showBulkBox, setShowBulkBox] = useState(false);
  const [newName, setNewName] = useState("");
  const [newBirthDate, setNewBirthDate] = useState("");
  const [newGender, setNewGender] = useState<StudentGender>("khac");
  const [newNickname, setNewNickname] = useState("");
  const [newFatherName, setNewFatherName] = useState("");
  const [newFatherPhone, setNewFatherPhone] = useState("");
  const [newMotherName, setNewMotherName] = useState("");
  const [newMotherPhone, setNewMotherPhone] = useState("");
  const [newAddress, setNewAddress] = useState("");
  const [newNotes, setNewNotes] = useState("");
  const [birthMonthFilter, setBirthMonthFilter] = useState<number | null>(null);
  const [exportingRosterExcel, setExportingRosterExcel] = useState(false);
  const [editingStudentId, setEditingStudentId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<{
    fullName: string;
    birthDate: string;
    gender: StudentGender;
    nickname: string;
    fatherName: string;
    fatherPhone: string;
    motherName: string;
    motherPhone: string;
    address: string;
    notes: string;
  }>({
    fullName: "",
    birthDate: "",
    gender: "khac",
    nickname: "",
    fatherName: "",
    fatherPhone: "",
    motherName: "",
    motherPhone: "",
    address: "",
    notes: "",
  });
  const [savingStudentEdit, setSavingStudentEdit] = useState(false);

  const currentCalendarMonth = new Date().getMonth() + 1;

  const getBirthMonthAndDay = (birthDate?: string): { month: number; day: number } | null => {
    if (!birthDate) return null;
    const match = birthDate.match(/^\d{4}-(\d{2})-(\d{2})$/);
    if (!match) return null;
    return { month: Number(match[1]), day: Number(match[2]) };
  };

  const birthdayCountsByMonth = useMemo(() => {
    const counts = new Array<number>(13).fill(0);
    for (const st of activeStudents) {
      const md = getBirthMonthAndDay(st.birthDate);
      if (md && md.month >= 1 && md.month <= 12) {
        counts[md.month] += 1;
      }
    }
    return counts;
  }, [activeStudents]);

  const filteredRosterStudents = useMemo(() => {
    if (birthMonthFilter === null) return activeStudents;
    return activeStudents
      .filter((st) => getBirthMonthAndDay(st.birthDate)?.month === birthMonthFilter)
      .sort((a, b) => {
        const da = getBirthMonthAndDay(a.birthDate)?.day ?? 99;
        const db = getBirthMonthAndDay(b.birthDate)?.day ?? 99;
        return da - db;
      });
  }, [activeStudents, birthMonthFilter]);

  const startEditStudent = (st: Student) => {
    setEditingStudentId(st.id);
    setEditDraft({
      fullName: st.fullName,
      birthDate: st.birthDate || "",
      gender: st.gender || "khac",
      nickname: st.nickname || "",
      fatherName: st.fatherName || "",
      fatherPhone: st.fatherPhone || "",
      motherName: st.motherName || "",
      motherPhone: st.motherPhone || "",
      address: st.address || "",
      notes: st.notes || "",
    });
  };

  const handleSaveStudentEdit = async (st: Student) => {
    if (!editDraft.fullName.trim()) return;
    setSavingStudentEdit(true);
    try {
      await onSaveStudent({
        id: st.id,
        fullName: editDraft.fullName.trim(),
        birthDate: editDraft.birthDate || "",
        gender: editDraft.gender,
        nickname: editDraft.nickname.trim(),
        fatherName: editDraft.fatherName.trim(),
        fatherPhone: editDraft.fatherPhone.trim(),
        motherName: editDraft.motherName.trim(),
        motherPhone: editDraft.motherPhone.trim(),
        address: editDraft.address.trim(),
        notes: editDraft.notes.trim(),
        parentName: st.parentName,
        parentPhone: st.parentPhone,
        isActive: st.isActive,
      });
      setEditingStudentId(null);
    } finally {
      setSavingStudentEdit(false);
    }
  };

  const handleExportRosterXlsx = async () => {
    setExportingRosterExcel(true);
    try {
      const filterLabel =
        birthMonthFilter !== null ? `Sinh nhật Tháng ${birthMonthFilter}` : undefined;
      const blob = await buildRosterXlsxBlob({
        students: filteredRosterStudents,
        profile,
        schoolYearName: schoolYear?.name || profile.schoolYear || "2026 - 2027",
        filterLabel,
      });
      const monthSuffix = birthMonthFilter !== null ? `_SinhNhat_T${birthMonthFilter}` : "";
      downloadBlob(
        blob,
        `DanhSachLop_${sanitizeVietnameseFileName(profile.className || "Lop")}${monthSuffix}.xlsx`,
      );
    } finally {
      setExportingRosterExcel(false);
    }
  };
  const [importingRosterExcel, setImportingRosterExcel] = useState(false);
  const [rosterImportError, setRosterImportError] = useState<string | null>(null);
  const rosterFileInputRef = useRef<HTMLInputElement>(null);

  const handleRosterExcelImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setImportingRosterExcel(true);
    setRosterImportError(null);
    try {
      const buf = await file.arrayBuffer();
      const parsed = await parseClassroomExcelBuffer(buf);
      await onImportClassroomExcel(parsed);
      setTab(parsed.kind === "health_check" ? "health" : "monthly");
    } catch (err) {
      setRosterImportError(err instanceof Error ? err.message : "Không đọc được file Excel.");
    } finally {
      setImportingRosterExcel(false);
    }
  };

  const studentsById = useMemo(() => new Map(students.map((s) => [s.id, s])), [students]);

  const currentMeta = CLASSROOM_TAB_META[tab];

  return (
    <div className="w-full p-4 sm:p-6 space-y-5">
      <input
        ref={rosterFileInputRef}
        type="file"
        accept=".xlsx"
        onChange={(e) => void handleRosterExcelImport(e)}
        className="hidden"
      />

      {/* Header đồng nhất chiều rộng full-width — không nhảy vị trí tab */}
      <div className="bg-white rounded-2xl border border-slate-200/90 p-4 shadow-xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              {currentMeta.title} — {profile.className} ({activeStudents.length} trẻ)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">{currentMeta.subtitle}</p>
          </div>
        </div>

        {/* Thanh tab ngang gọn chỉ hiện trên di động (< lg) hoặc khi Sidebar desktop đang thu gọn */}
        <div
          className={`${
            showInlineTabs ? "flex" : "flex lg:hidden"
          } flex-wrap items-center gap-1 bg-slate-100 p-1 rounded-xl text-xs w-fit max-w-full`}
        >
          {(
            [
              ["attendance", "Điểm danh ngày", CheckCircle2],
              ["monthly", "Công ăn tháng", CalendarDays],
              ["health", "Cân đo sức khỏe", Activity],
              ["assessments", "Đánh giá trẻ", ClipboardCheck],
              ["roster", `Danh sách (${activeStudents.length})`, Users],
            ] as const
          ).map(([id, label, Icon]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`px-3 py-1.5 rounded-lg font-semibold inline-flex items-center gap-1.5 transition cursor-pointer ${
                tab === id
                  ? "bg-white text-orange-700 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <Icon size={14} />
              {label}
            </button>
          ))}
        </div>
      </div>

      {rosterImportError && (
        <div className="bg-rose-50 border border-rose-200 text-rose-700 rounded-xl px-4 py-2.5 text-xs font-medium">
          {rosterImportError}
        </div>
      )}

      {/* Prompt nhập danh sách trẻ nếu lớp chưa có bé nào */}
      {activeStudents.length === 0 && tab !== "roster" && (
        <div className="bg-white rounded-2xl border border-dashed border-orange-300 p-8 text-center space-y-3">
          <div className="text-sm font-bold text-slate-800">Lớp chưa có danh sách trẻ</div>
          <p className="text-xs text-slate-500 max-w-lg mx-auto">
            Cô có thể <strong>Nhập thẳng từ file Excel Công ăn / Cân đo (.xlsx)</strong> có sẵn để
            tạo danh sách trẻ + ngày sinh + dữ liệu trong 1 bước, hoặc dán danh sách tên bé thủ công.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              disabled={importingRosterExcel}
              onClick={() => rosterFileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
            >
              {importingRosterExcel ? (
                <Loader2 size={14} className="animate-spin" />
              ) : (
                <Upload size={14} />
              )}
              Nhập từ file Excel (.xlsx)
            </button>
            <button
              type="button"
              onClick={() => {
                setTab("roster");
                setShowBulkBox(true);
              }}
              className="px-4 py-2 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-xs font-semibold cursor-pointer"
            >
              Dán danh sách trẻ thủ công
            </button>
          </div>
        </div>
      )}

      {/* ==================== TAB 1: ĐIỂM DANH NGÀY ==================== */}
      {tab === "attendance" && activeStudents.length > 0 && (
        <div className="space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200/90 p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex flex-wrap items-center gap-3">
              <label className="font-semibold text-slate-600 flex items-center gap-2">
                Ngày điểm danh:
                <input
                  type="date"
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  className="px-3 py-1.5 rounded-xl border border-slate-200 font-semibold text-slate-800"
                />
              </label>
              {matchingDayEntry ? (
                <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 font-semibold">
                  Khớp Tuần {matchingDayEntry.week.weekNumber} — Tự đồng bộ sang mục VI. Nhật ký ngày
                </span>
              ) : (
                <span className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-500">
                  Ngày ngoài lịch tuần (chỉ lưu bảng điểm danh)
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  const allPresent: Record<string, DraftAttendanceRow> = {};
                  for (const st of activeStudents) {
                    allPresent[st.id] = {
                      studentId: st.id,
                      status: "present",
                      reason: "",
                      healthNote: attendanceDraft[st.id]?.healthNote ?? "",
                    };
                  }
                  setAttendanceDraft(allPresent);
                }}
                className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 font-semibold text-slate-700 cursor-pointer"
              >
                Tất cả Có mặt
              </button>
              <button
                type="button"
                onClick={handleExportAttendanceCsv}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-200 hover:bg-slate-50 font-semibold text-slate-700 cursor-pointer"
              >
                <FileSpreadsheet size={14} />
                Xuất Excel
              </button>
              <button
                type="button"
                disabled={savingAttendance}
                onClick={() => void handleSaveAttendance()}
                className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-orange-500 hover:bg-orange-600 text-white font-semibold shadow-xs cursor-pointer"
              >
                <Save size={14} />
                {savingAttendance ? "Đang lưu..." : "Lưu điểm danh"}
              </button>
            </div>
          </div>

          {/* 4 thẻ KPI gọn */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div className="bg-white rounded-2xl border border-slate-200/80 p-3.5">
              <div className="text-slate-500">Tổng sĩ số</div>
              <div className="text-2xl font-bold text-slate-900 mt-0.5">{liveSummary.totalActive}</div>
            </div>
            <div className="bg-emerald-50/70 rounded-2xl border border-emerald-200 p-3.5">
              <div className="text-emerald-700 font-semibold">Có mặt</div>
              <div className="text-2xl font-bold text-emerald-700 mt-0.5">{liveSummary.presentCount}</div>
            </div>
            <div className="bg-amber-50/70 rounded-2xl border border-amber-200 p-3.5">
              <div className="text-amber-700 font-semibold">Vắng có phép</div>
              <div className="text-2xl font-bold text-amber-700 mt-0.5">{liveSummary.excusedCount}</div>
            </div>
            <div className="bg-rose-50/70 rounded-2xl border border-rose-200 p-3.5">
              <div className="text-rose-700 font-semibold">Vắng không phép</div>
              <div className="text-2xl font-bold text-rose-700 mt-0.5">{liveSummary.unexcusedCount}</div>
            </div>
          </div>

          {/* Danh sách điểm danh 1 chạm */}
          <div className="bg-white rounded-2xl border border-slate-200/90 divide-y divide-slate-100 overflow-hidden">
            {activeStudents.map((st, idx) => {
              const row = attendanceDraft[st.id] ?? {
                studentId: st.id,
                status: "present" as AttendanceStatus,
                reason: "",
                healthNote: "",
              };

              return (
                <div
                  key={st.id}
                  className="p-3 flex flex-col md:flex-row md:items-center gap-2.5 md:gap-4 text-xs hover:bg-slate-50/60"
                >
                  <div className="flex items-center gap-2.5 min-w-0 md:w-60 shrink-0">
                    <span className="w-6 h-6 rounded-full bg-slate-100 text-slate-600 font-bold flex items-center justify-center shrink-0">
                      {idx + 1}
                    </span>
                    <div className="min-w-0">
                      <div className="font-bold text-slate-800 truncate">{st.fullName}</div>
                      {st.nickname && (
                        <div className="text-[11px] text-slate-400">Ở nhà: {st.nickname}</div>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {(
                      [
                        ["present", "Có mặt", "bg-emerald-600 text-white", "bg-slate-100 text-slate-600"],
                        ["absent_excused", "Vắng CP", "bg-amber-500 text-white", "bg-slate-100 text-slate-600"],
                        ["absent_unexcused", "Vắng KP", "bg-rose-500 text-white", "bg-slate-100 text-slate-600"],
                      ] as const
                    ).map(([status, label, activeCls, idleCls]) => (
                      <button
                        key={status}
                        type="button"
                        onClick={() => updateRow(st.id, { status })}
                        className={`px-2.5 py-1.5 rounded-lg font-semibold transition cursor-pointer ${
                          row.status === status ? activeCls : idleCls
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>

                  <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {row.status !== "present" ? (
                      <input
                        type="text"
                        value={row.reason}
                        onChange={(e) => updateRow(st.id, { reason: e.target.value })}
                        placeholder="Lý do vắng (vd: ốm, về quê)..."
                        className="px-2.5 py-1.5 rounded-lg border border-amber-200 bg-amber-50/40 outline-none"
                      />
                    ) : (
                      <div className="hidden sm:block" />
                    )}
                    <input
                      type="text"
                      value={row.healthNote}
                      onChange={(e) => updateRow(st.id, { healthNote: e.target.value })}
                      placeholder="Ghi chú sức khỏe / ăn ngủ..."
                      className="px-2.5 py-1.5 rounded-lg border border-slate-200 outline-none focus:border-orange-400"
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ==================== TAB 2: ĐÁNH GIÁ TRẺ (MT/CS & CUỐI NGÀY) ==================== */}
      {tab === "assessments" && activeStudents.length > 0 && (
        <div className="space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200/90 p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl">
              <button
                type="button"
                onClick={() => setAssessMode("theme")}
                className={`px-3 py-1.5 rounded-lg font-semibold cursor-pointer ${
                  assessMode === "theme" ? "bg-white text-orange-700 shadow-xs" : "text-slate-600"
                }`}
              >
                Bảng kiểm cuối chủ đề (MT/CS)
              </button>
              <button
                type="button"
                onClick={() => setAssessMode("daily")}
                className={`px-3 py-1.5 rounded-lg font-semibold cursor-pointer ${
                  assessMode === "daily" ? "bg-white text-orange-700 shadow-xs" : "text-slate-600"
                }`}
              >
                Nhận xét nhanh cuối ngày
              </button>
            </div>

            {assessMode === "theme" && selectedTheme && (
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={selectedTheme.id}
                  onChange={(e) => setSelectedThemeId(e.target.value)}
                  className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white font-semibold"
                >
                  {themes.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.themeName}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => {
                    const csv = buildThemeAssessmentCsv(selectedTheme, activeStudents, assessments);
                    downloadBlob(
                      new Blob([csv], { type: "text/csv;charset=utf-8" }),
                      `DanhGiaChuDe_${sanitizeVietnameseFileName(selectedTheme.themeName)}.csv`,
                    );
                  }}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-200 hover:bg-slate-50 font-semibold cursor-pointer"
                >
                  <FileSpreadsheet size={14} />
                  Xuất Excel
                </button>
                <button
                  type="button"
                  disabled={exportingWord}
                  onClick={async () => {
                    setExportingWord(true);
                    try {
                      const blob = await buildThemeAssessmentDocxBlob(
                        selectedTheme,
                        activeStudents,
                        assessments,
                        profile,
                      );
                      downloadBlob(
                        blob,
                        `DanhGiaChuDe_${sanitizeVietnameseFileName(selectedTheme.themeName)}.docx`,
                      );
                    } finally {
                      setExportingWord(false);
                    }
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-semibold cursor-pointer"
                >
                  <Download size={14} />
                  {exportingWord ? "Đang xuất..." : "Xuất Word (.docx)"}
                </button>
              </div>
            )}
          </div>

          {assessMode === "theme" && selectedTheme && (
            <div className="bg-white rounded-2xl border border-slate-200/90 overflow-x-auto">
              <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-100 text-[11.5px] text-slate-500">
                Bấm <strong>Tất cả Đạt</strong> ở đầu từng cột để chấm nhanh cả lớp, hoặc bấm từng ô để chuyển:{" "}
                <strong className="text-emerald-700">Đạt</strong> →{" "}
                <strong className="text-amber-700">Đang rèn</strong> →{" "}
                <strong className="text-rose-700">Cần hỗ trợ</strong>
              </div>
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50">
                    <th className="sticky left-0 z-10 bg-slate-50 text-left px-3.5 py-3 font-bold text-slate-700 min-w-[215px] whitespace-nowrap border-r border-slate-200">
                      Họ và tên trẻ
                    </th>
                    {themeGoals.map((g, idx) => {
                      const allAchieved =
                        activeStudents.length > 0 &&
                        activeStudents.every(
                          (st) => themeAssessmentsMap.get(`${st.id}__${g.id}`)?.rating === "achieved",
                        );
                      const isUpdatingCol = bulkGoalId === g.id;
                      return (
                        <th
                          key={g.id}
                          className="p-2.5 text-center font-bold text-slate-700 min-w-[120px] align-top"
                          title={`${g.domain}: ${g.objective}`}
                        >
                          <div className="whitespace-nowrap">{g.mtCode.trim() || `MT ${idx + 1}`}</div>
                          <div className="text-[10px] font-normal text-slate-400 truncate max-w-[120px] mx-auto">
                            {g.domain}
                          </div>
                          <button
                            type="button"
                            disabled={allAchieved || bulkGoalId !== null}
                            onClick={() => void handleMarkGoalColumnAllAchieved(g)}
                            title={
                              allAchieved
                                ? "Cả lớp đã đạt mục tiêu này"
                                : `Chấm nhanh tất cả ${activeStudents.length} trẻ là Đạt cho ${g.mtCode.trim() || `MT ${idx + 1}`}`
                            }
                            className={`mt-1.5 inline-flex items-center gap-0.5 px-2 py-0.5 rounded-md text-[10px] font-semibold whitespace-nowrap transition ${
                              allAchieved
                                ? "bg-emerald-50 text-emerald-600 border border-emerald-200 cursor-default"
                                : "bg-white text-emerald-700 border border-emerald-200 hover:bg-emerald-50 cursor-pointer disabled:opacity-50"
                            }`}
                          >
                            {isUpdatingCol ? (
                              <Loader2 size={10} className="animate-spin" />
                            ) : (
                              <Check size={10} />
                            )}
                            {allAchieved ? "Đủ Đạt" : "Tất cả Đạt"}
                          </button>
                        </th>
                      );
                    })}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {activeStudents.map((st, idx) => (
                    <tr key={st.id} className="group hover:bg-slate-50/60">
                      <td className="sticky left-0 z-10 bg-white group-hover:bg-slate-50 px-3.5 py-2.5 font-semibold text-slate-800 whitespace-nowrap border-r border-slate-100">
                        {idx + 1}. {st.fullName}
                      </td>
                      {themeGoals.map((g) => {
                        const existing = themeAssessmentsMap.get(`${st.id}__${g.id}`);
                        const badge =
                          existing?.rating === "achieved"
                            ? { label: "Đạt", cls: "bg-emerald-100 text-emerald-700 border-emerald-200" }
                            : existing?.rating === "in_progress"
                              ? { label: "Đang rèn", cls: "bg-amber-100 text-amber-700 border-amber-200" }
                              : existing?.rating === "needs_support"
                                ? { label: "Cần hỗ trợ", cls: "bg-rose-100 text-rose-700 border-rose-200" }
                                : { label: "Chưa chấm", cls: "bg-slate-50 text-slate-400 border-slate-200" };

                        return (
                          <td key={g.id} className="p-2 text-center">
                            <button
                              type="button"
                              onClick={() => void cycleThemeRating(st, g)}
                              className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold whitespace-nowrap transition cursor-pointer ${badge.cls}`}
                            >
                              {badge.label}
                            </button>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {assessMode === "daily" && (
            <div className="space-y-4">
              <div className="bg-white rounded-2xl border border-slate-200/90 p-4 space-y-3 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="font-bold text-slate-800">
                    Ghi nhận xét nổi bật ngày{" "}
                    {formatVietnameseDate(selectedDate) || formatShortVnDate(selectedDate)}
                  </div>
                  <div className="flex items-center gap-2">
                    <label className="inline-flex items-center gap-1.5 text-slate-500 font-medium">
                      <span>Ngày:</span>
                      <input
                        type="date"
                        value={selectedDate}
                        onChange={(e) => {
                          if (e.target.value) setSelectedDate(e.target.value);
                        }}
                        className="px-2.5 py-1 rounded-lg border border-slate-200 bg-white font-semibold text-slate-800 outline-none focus:border-orange-400"
                      />
                    </label>
                    <button
                      type="button"
                      onClick={() => setSelectedDate(new Date().toISOString().slice(0, 10))}
                      className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold cursor-pointer"
                    >
                      Hôm nay
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                  <select
                    value={dailyStudentId}
                    onChange={(e) => setDailyStudentId(e.target.value)}
                    className="sm:col-span-4 px-3 py-2 rounded-xl border border-slate-200 bg-white font-semibold"
                  >
                    <option value="">-- Chọn trẻ cần ghi nhận --</option>
                    {activeStudents.map((st) => (
                      <option key={st.id} value={st.id}>
                        {st.fullName}
                      </option>
                    ))}
                  </select>
                  <select
                    value={dailyRating}
                    onChange={(e) => setDailyRating(e.target.value as AssessmentRating)}
                    className="sm:col-span-3 px-3 py-2 rounded-xl border border-slate-200 bg-white font-semibold"
                  >
                    <option value="achieved">Tốt / Đạt</option>
                    <option value="in_progress">Đang tiến bộ</option>
                    <option value="needs_support">Cần cô hỗ trợ thêm</option>
                  </select>
                  <input
                    type="text"
                    value={dailyComment}
                    onChange={(e) => setDailyComment(e.target.value)}
                    placeholder="Ví dụ: Tích cực giơ tay, đếm đúng phạm vi 8..."
                    className="sm:col-span-5 px-3 py-2 rounded-xl border border-slate-200 outline-none focus:border-orange-400"
                  />
                </div>
                <div className="flex justify-end">
                  <button
                    type="button"
                    disabled={!dailyStudentId || !dailyComment.trim()}
                    onClick={async () => {
                      await onSaveAssessment({
                        studentId: dailyStudentId,
                        assessmentType: "daily",
                        dayPlanId: matchingDayEntry?.day.id ?? null,
                        assessmentDate: selectedDate,
                        rating: dailyRating,
                        comment: dailyComment.trim(),
                      });
                      setDailyComment("");
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-orange-500 hover:bg-orange-600 disabled:opacity-50 text-white font-semibold cursor-pointer"
                  >
                    <Plus size={14} />
                    Lưu nhận xét ngày
                  </button>
                </div>
              </div>

              <div className="bg-white rounded-2xl border border-slate-200/90 divide-y divide-slate-100 text-xs">
                {dailyAssessmentsForDate.length === 0 ? (
                  <div className="p-6 text-center text-slate-400">
                    Chưa có nhận xét riêng nào trong ngày {formatShortVnDate(selectedDate)}.
                  </div>
                ) : (
                  dailyAssessmentsForDate.map((item) => {
                    const st = studentsById.get(item.studentId);
                    const ratingPill =
                      item.rating === "achieved"
                        ? { label: "Tốt / Đạt", cls: "bg-emerald-50 text-emerald-700 border-emerald-200" }
                        : item.rating === "in_progress"
                          ? { label: "Đang tiến bộ", cls: "bg-amber-50 text-amber-700 border-amber-200" }
                          : { label: "Cần hỗ trợ", cls: "bg-rose-50 text-rose-700 border-rose-200" };
                    return (
                      <div key={item.id} className="p-3.5 flex items-center justify-between gap-3">
                        <div className="space-y-0.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-bold text-slate-800">{st?.fullName || "Trẻ"}</span>
                            <span className={`px-2 py-0.5 rounded-md border text-[10.5px] font-semibold ${ratingPill.cls}`}>
                              {ratingPill.label}
                            </span>
                          </div>
                          <div className="text-slate-600">{item.comment}</div>
                        </div>
                        <button
                          type="button"
                          onClick={() => void onDeleteAssessment(item.id)}
                          className="p-1.5 text-slate-300 hover:text-red-500 cursor-pointer"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ==================== TAB 2: CÔNG ĂN THÁNG ==================== */}
      {tab === "monthly" && activeStudents.length > 0 && (
        <MonthlyMealPanel
          profile={profile}
          schoolYear={schoolYear}
          students={students}
          attendanceRecords={attendanceRecords}
          monthlyMealCalendars={monthlyMealCalendars}
          onToggleCell={onToggleSingleAttendance}
          onMarkWholeDayPresent={onMarkWholeDayPresent}
          onSaveExcludedDates={onSaveExcludedDates}
          onImportExcel={onImportClassroomExcel}
        />
      )}

      {/* ==================== TAB 3: CÂN ĐO SỨC KHỎE ==================== */}
      {tab === "health" && activeStudents.length > 0 && (
        <HealthCheckPanel
          profile={profile}
          schoolYear={schoolYear}
          students={students}
          healthRounds={healthRounds}
          healthMeasurements={healthMeasurements}
          onSaveRound={onSaveHealthRound}
          onDeleteRound={onDeleteHealthRound}
          onSaveMeasurements={onSaveHealthMeasurements}
          onImportExcel={onImportClassroomExcel}
        />
      )}

      {/* ==================== TAB 5: DANH SÁCH TRẺ ==================== */}
      {tab === "roster" && (
        <div className="space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200/90 p-4 space-y-3 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="font-bold text-slate-800 flex items-center gap-1.5">
                <UserPlus size={15} className="text-orange-500" />
                Thêm trẻ vào lớp
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={importingRosterExcel}
                  onClick={() => rosterFileInputRef.current?.click()}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-50 text-emerald-700 hover:bg-emerald-100 font-semibold cursor-pointer"
                >
                  {importingRosterExcel ? (
                    <Loader2 size={13} className="animate-spin" />
                  ) : (
                    <Upload size={13} />
                  )}
                  Nhập từ Excel (.xlsx)
                </button>
                <button
                  type="button"
                  disabled={exportingRosterExcel || filteredRosterStudents.length === 0}
                  onClick={() => void handleExportRosterXlsx()}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-semibold shadow-xs cursor-pointer"
                >
                  {exportingRosterExcel ? (
                    <Loader2 size={13} className="animate-spin" />
                  ) : (
                    <FileSpreadsheet size={13} />
                  )}
                  {birthMonthFilter !== null
                    ? `Xuất Excel T${birthMonthFilter} (.xlsx)`
                    : "Xuất Excel (.xlsx)"}
                </button>
                <button
                  type="button"
                  onClick={() => setShowBulkBox((v) => !v)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-orange-50 text-orange-700 hover:bg-orange-100 font-semibold cursor-pointer"
                >
                  <FileText size={13} />
                  {showBulkBox ? "Thêm từng bé" : "Dán nhanh danh sách cả lớp"}
                </button>
              </div>
            </div>

            {showBulkBox ? (
              <div className="space-y-2.5">
                <textarea
                  rows={5}
                  value={bulkText}
                  onChange={(e) => setBulkText(e.target.value)}
                  placeholder={"Dán danh sách mỗi dòng 1 tên bé, ví dụ:\n1. Nguyễn Minh An\n2. Trần Gia Bảo\n3. Lê Hà Chi"}
                  className="w-full p-3 rounded-xl border border-slate-200 outline-none focus:border-orange-400"
                />
                <div className="flex justify-end">
                  <button
                    type="button"
                    disabled={!bulkText.trim()}
                    onClick={async () => {
                      await onAddStudentsBulk(bulkText);
                      setBulkText("");
                      setShowBulkBox(false);
                    }}
                    className="px-4 py-2 rounded-xl bg-orange-500 hover:bg-orange-600 disabled:opacity-50 text-white font-semibold cursor-pointer"
                  >
                    Nhập danh sách vào lớp
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-2.5">
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                  <input
                    type="text"
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="Họ và tên bé..."
                    className="sm:col-span-3 px-3 py-2 rounded-xl border border-slate-200 outline-none focus:border-orange-400"
                  />
                  <input
                    type="date"
                    value={newBirthDate}
                    onChange={(e) => setNewBirthDate(e.target.value)}
                    title="Ngày sinh"
                    className="sm:col-span-2 px-2.5 py-2 rounded-xl border border-slate-200 outline-none"
                  />
                  <select
                    value={newGender}
                    onChange={(e) => setNewGender(e.target.value as StudentGender)}
                    className="sm:col-span-2 px-2.5 py-2 rounded-xl border border-slate-200 bg-white outline-none"
                  >
                    <option value="khac">Giới tính...</option>
                    <option value="nam">Nam</option>
                    <option value="nu">Nữ</option>
                  </select>
                  <input
                    type="text"
                    value={newNickname}
                    onChange={(e) => setNewNickname(e.target.value)}
                    placeholder="Tên ở nhà"
                    className="sm:col-span-2 px-3 py-2 rounded-xl border border-slate-200 outline-none"
                  />
                  <input
                    type="text"
                    value={newNotes}
                    onChange={(e) => setNewNotes(e.target.value)}
                    placeholder="Lưu ý (dị ứng, sức khỏe...)"
                    className="sm:col-span-3 px-3 py-2 rounded-xl border border-slate-200 outline-none"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                  <input
                    type="text"
                    value={newFatherName}
                    onChange={(e) => setNewFatherName(e.target.value)}
                    placeholder="Họ tên bố..."
                    className="sm:col-span-2 px-3 py-2 rounded-xl border border-slate-200 outline-none focus:border-orange-400"
                  />
                  <input
                    type="tel"
                    value={newFatherPhone}
                    onChange={(e) => setNewFatherPhone(e.target.value)}
                    placeholder="SĐT bố..."
                    className="sm:col-span-2 px-3 py-2 rounded-xl border border-slate-200 outline-none focus:border-orange-400"
                  />
                  <input
                    type="text"
                    value={newMotherName}
                    onChange={(e) => setNewMotherName(e.target.value)}
                    placeholder="Họ tên mẹ..."
                    className="sm:col-span-2 px-3 py-2 rounded-xl border border-slate-200 outline-none focus:border-orange-400"
                  />
                  <input
                    type="tel"
                    value={newMotherPhone}
                    onChange={(e) => setNewMotherPhone(e.target.value)}
                    placeholder="SĐT mẹ..."
                    className="sm:col-span-2 px-3 py-2 rounded-xl border border-slate-200 outline-none focus:border-orange-400"
                  />
                  <input
                    type="text"
                    value={newAddress}
                    onChange={(e) => setNewAddress(e.target.value)}
                    placeholder="Địa chỉ nhà..."
                    className="sm:col-span-3 px-3 py-2 rounded-xl border border-slate-200 outline-none focus:border-orange-400"
                  />
                  <button
                    type="button"
                    disabled={!newName.trim()}
                    onClick={async () => {
                      await onSaveStudent({
                        fullName: newName.trim(),
                        birthDate: newBirthDate || "",
                        gender: newGender,
                        nickname: newNickname.trim(),
                        fatherName: newFatherName.trim(),
                        fatherPhone: newFatherPhone.trim(),
                        motherName: newMotherName.trim(),
                        motherPhone: newMotherPhone.trim(),
                        address: newAddress.trim(),
                        notes: newNotes.trim(),
                        sortOrder: activeStudents.length + 1,
                      });
                      setNewName("");
                      setNewBirthDate("");
                      setNewGender("khac");
                      setNewNickname("");
                      setNewFatherName("");
                      setNewFatherPhone("");
                      setNewMotherName("");
                      setNewMotherPhone("");
                      setNewAddress("");
                      setNewNotes("");
                    }}
                    className="sm:col-span-1 px-3 py-2 rounded-xl bg-orange-500 hover:bg-orange-600 disabled:opacity-50 text-white font-semibold cursor-pointer"
                  >
                    + Thêm
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Bộ lọc ngày sinh theo tháng (Quản lý sinh nhật) */}
          {activeStudents.length > 0 && (
            <div className="bg-white rounded-2xl border border-slate-200/90 px-4 py-3 text-xs space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 font-bold text-slate-700">
                  <Cake size={15} className="text-pink-500" />
                  <span>Lọc sinh nhật theo tháng</span>
                  {birthMonthFilter !== null && (
                    <span className="ml-1 px-2 py-0.5 rounded-full bg-pink-50 text-pink-700 border border-pink-200 text-[11px] font-semibold">
                      Tháng {birthMonthFilter}: {filteredRosterStudents.length} bé
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setBirthMonthFilter(null)}
                    className={`px-2.5 py-1 rounded-lg font-semibold transition cursor-pointer ${
                      birthMonthFilter === null
                        ? "bg-slate-800 text-white"
                        : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                    }`}
                  >
                    Tất cả ({activeStudents.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setBirthMonthFilter(currentCalendarMonth)}
                    className={`px-2.5 py-1 rounded-lg font-semibold transition cursor-pointer ${
                      birthMonthFilter === currentCalendarMonth
                        ? "bg-pink-600 text-white"
                        : "bg-pink-50 text-pink-700 hover:bg-pink-100"
                    }`}
                  >
                    Tháng này (T{currentCalendarMonth} • {birthdayCountsByMonth[currentCalendarMonth]})
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {Array.from({ length: 12 }, (_, idx) => idx + 1).map((m) => {
                  const count = birthdayCountsByMonth[m];
                  const active = birthMonthFilter === m;
                  return (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setBirthMonthFilter(active ? null : m)}
                      className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold transition cursor-pointer ${
                        active
                          ? "bg-orange-500 text-white border-orange-500 shadow-xs"
                          : count > 0
                            ? "bg-white text-slate-700 border-slate-200 hover:border-orange-300 hover:text-orange-700"
                            : "bg-slate-50 text-slate-400 border-slate-100 hover:border-slate-200"
                      }`}
                    >
                      T{m}
                      <span className={`ml-1 ${active ? "text-orange-100" : "text-slate-400"}`}>
                        ({count})
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="bg-white rounded-2xl border border-slate-200/90 overflow-x-auto text-xs">
            {activeStudents.length === 0 ? (
              <div className="p-8 text-center text-slate-400">
                Chưa có học sinh nào. Hãy bấm <strong>Nhập từ Excel (.xlsx)</strong> hoặc dán nhanh danh sách lớp ở khung phía trên!
              </div>
            ) : filteredRosterStudents.length === 0 ? (
              <div className="p-8 text-center text-slate-400 space-y-2">
                <div>Không có bé nào có sinh nhật trong <strong>Tháng {birthMonthFilter}</strong>.</div>
                <button
                  type="button"
                  onClick={() => setBirthMonthFilter(null)}
                  className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold cursor-pointer"
                >
                  Xem toàn bộ lớp
                </button>
              </div>
            ) : (
              <table className="w-full border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-700">
                    <th className="sticky left-0 z-10 bg-slate-50 px-3 py-2.5 text-center font-bold w-12">
                      STT
                    </th>
                    <th className="sticky left-12 z-10 bg-slate-50 px-3 py-2.5 text-left font-bold min-w-[185px] whitespace-nowrap border-r border-slate-200">
                      Họ và tên bé
                    </th>
                    <th className="px-3 py-2.5 text-center font-bold min-w-[115px] whitespace-nowrap">
                      Ngày sinh
                    </th>
                    <th className="px-3 py-2.5 text-center font-bold min-w-[85px] whitespace-nowrap">
                      Giới tính
                    </th>
                    <th className="px-3 py-2.5 text-left font-bold min-w-[115px] whitespace-nowrap">
                      Tên ở nhà
                    </th>
                    <th className="px-3 py-2.5 text-left font-bold min-w-[160px] whitespace-nowrap">
                      Họ tên bố
                    </th>
                    <th className="px-3 py-2.5 text-center font-bold min-w-[125px] whitespace-nowrap">
                      SĐT bố
                    </th>
                    <th className="px-3 py-2.5 text-left font-bold min-w-[160px] whitespace-nowrap">
                      Họ tên mẹ
                    </th>
                    <th className="px-3 py-2.5 text-center font-bold min-w-[125px] whitespace-nowrap">
                      SĐT mẹ
                    </th>
                    <th className="px-3 py-2.5 text-left font-bold min-w-[200px] whitespace-nowrap">
                      Địa chỉ nhà
                    </th>
                    <th className="px-3 py-2.5 text-left font-bold min-w-[160px] whitespace-nowrap">
                      Lưu ý
                    </th>
                    <th className="px-3 py-2.5 text-center font-bold w-24 whitespace-nowrap">
                      Thao tác
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredRosterStudents.map((st, idx) => {
                    const isEditing = editingStudentId === st.id;
                    return (
                      <tr key={st.id} className="group hover:bg-slate-50/70">
                        <td className="sticky left-0 z-10 bg-white group-hover:bg-slate-50 px-3 py-2 text-center">
                          <span className="inline-flex w-6 h-6 rounded-full bg-orange-100 text-orange-700 font-bold items-center justify-center">
                            {idx + 1}
                          </span>
                        </td>
                        <td className="sticky left-12 z-10 bg-white group-hover:bg-slate-50 px-3 py-2 font-semibold text-slate-800 whitespace-nowrap border-r border-slate-100">
                          {isEditing ? (
                            <input
                              type="text"
                              value={editDraft.fullName}
                              onChange={(e) =>
                                setEditDraft((p) => ({ ...p, fullName: e.target.value }))
                              }
                              className="w-full min-w-[155px] px-2.5 py-1 rounded-lg border border-orange-300 bg-white outline-none"
                            />
                          ) : (
                            st.fullName
                          )}
                        </td>
                        <td className="px-3 py-2 text-center text-slate-600 whitespace-nowrap">
                          {isEditing ? (
                            <input
                              type="date"
                              value={editDraft.birthDate}
                              onChange={(e) =>
                                setEditDraft((p) => ({ ...p, birthDate: e.target.value }))
                              }
                              className="px-2 py-1 rounded-lg border border-slate-200 bg-white outline-none"
                            />
                          ) : st.birthDate ? (
                            <span
                              className={
                                birthMonthFilter !== null
                                  ? "px-2 py-0.5 rounded-md bg-pink-50 text-pink-700 font-semibold"
                                  : ""
                              }
                            >
                              {formatShortVnDate(st.birthDate)}
                            </span>
                          ) : (
                            <span className="text-slate-300">—</span>
                          )}
                        </td>
                        <td className="px-3 py-2 text-center whitespace-nowrap">
                          {isEditing ? (
                            <select
                              value={editDraft.gender}
                              onChange={(e) =>
                                setEditDraft((p) => ({
                                  ...p,
                                  gender: e.target.value as StudentGender,
                                }))
                              }
                              className="px-2 py-1 rounded-lg border border-slate-200 bg-white outline-none"
                            >
                              <option value="khac">—</option>
                              <option value="nam">Nam</option>
                              <option value="nu">Nữ</option>
                            </select>
                          ) : st.gender === "nam" ? (
                            <span className="px-2 py-0.5 rounded-md bg-sky-50 text-sky-700 font-semibold">
                              Nam
                            </span>
                          ) : st.gender === "nu" ? (
                            <span className="px-2 py-0.5 rounded-md bg-pink-50 text-pink-700 font-semibold">
                              Nữ
                            </span>
                          ) : (
                            <span className="text-slate-300">—</span>
                          )}
                        </td>
                        <td className="px-3 py-2 text-slate-600 whitespace-nowrap">
                          {isEditing ? (
                            <input
                              type="text"
                              value={editDraft.nickname}
                              onChange={(e) =>
                                setEditDraft((p) => ({ ...p, nickname: e.target.value }))
                              }
                              placeholder="Tên ở nhà"
                              className="w-full min-w-[100px] px-2.5 py-1 rounded-lg border border-slate-200 bg-white outline-none"
                            />
                          ) : (
                            st.nickname || <span className="text-slate-300">—</span>
                          )}
                        </td>
                        <td className="px-3 py-2 text-slate-700 whitespace-nowrap">
                          {isEditing ? (
                            <input
                              type="text"
                              value={editDraft.fatherName}
                              onChange={(e) =>
                                setEditDraft((p) => ({ ...p, fatherName: e.target.value }))
                              }
                              placeholder="Họ tên bố"
                              className="w-full min-w-[140px] px-2.5 py-1 rounded-lg border border-slate-200 bg-white outline-none"
                            />
                          ) : (
                            st.fatherName || <span className="text-slate-300">—</span>
                          )}
                        </td>
                        <td className="px-3 py-2 text-center whitespace-nowrap">
                          {isEditing ? (
                            <input
                              type="tel"
                              value={editDraft.fatherPhone}
                              onChange={(e) =>
                                setEditDraft((p) => ({ ...p, fatherPhone: e.target.value }))
                              }
                              placeholder="SĐT bố"
                              className="w-full min-w-[110px] px-2 py-1 rounded-lg border border-slate-200 bg-white outline-none"
                            />
                          ) : st.fatherPhone ? (
                            <a
                              href={`tel:${st.fatherPhone.replace(/\s+/g, "")}`}
                              className="inline-flex items-center gap-1 text-sky-700 hover:underline font-medium"
                            >
                              <Phone size={11} />
                              {st.fatherPhone}
                            </a>
                          ) : (
                            <span className="text-slate-300">—</span>
                          )}
                        </td>
                        <td className="px-3 py-2 text-slate-700 whitespace-nowrap">
                          {isEditing ? (
                            <input
                              type="text"
                              value={editDraft.motherName}
                              onChange={(e) =>
                                setEditDraft((p) => ({ ...p, motherName: e.target.value }))
                              }
                              placeholder="Họ tên mẹ"
                              className="w-full min-w-[140px] px-2.5 py-1 rounded-lg border border-slate-200 bg-white outline-none"
                            />
                          ) : (
                            st.motherName || <span className="text-slate-300">—</span>
                          )}
                        </td>
                        <td className="px-3 py-2 text-center whitespace-nowrap">
                          {isEditing ? (
                            <input
                              type="tel"
                              value={editDraft.motherPhone}
                              onChange={(e) =>
                                setEditDraft((p) => ({ ...p, motherPhone: e.target.value }))
                              }
                              placeholder="SĐT mẹ"
                              className="w-full min-w-[110px] px-2 py-1 rounded-lg border border-slate-200 bg-white outline-none"
                            />
                          ) : st.motherPhone ? (
                            <a
                              href={`tel:${st.motherPhone.replace(/\s+/g, "")}`}
                              className="inline-flex items-center gap-1 text-pink-700 hover:underline font-medium"
                            >
                              <Phone size={11} />
                              {st.motherPhone}
                            </a>
                          ) : (
                            <span className="text-slate-300">—</span>
                          )}
                        </td>
                        <td className="px-3 py-2 text-slate-600">
                          {isEditing ? (
                            <input
                              type="text"
                              value={editDraft.address}
                              onChange={(e) =>
                                setEditDraft((p) => ({ ...p, address: e.target.value }))
                              }
                              placeholder="Địa chỉ nhà..."
                              className="w-full min-w-[180px] px-2.5 py-1 rounded-lg border border-slate-200 bg-white outline-none"
                            />
                          ) : (
                            st.address || <span className="text-slate-300">—</span>
                          )}
                        </td>
                        <td className="px-3 py-2 text-amber-700">
                          {isEditing ? (
                            <input
                              type="text"
                              value={editDraft.notes}
                              onChange={(e) =>
                                setEditDraft((p) => ({ ...p, notes: e.target.value }))
                              }
                              placeholder="Lưu ý..."
                              className="w-full min-w-[140px] px-2.5 py-1 rounded-lg border border-slate-200 bg-white text-slate-700 outline-none"
                            />
                          ) : (
                            st.notes || <span className="text-slate-300">—</span>
                          )}
                        </td>
                        <td className="px-3 py-2 text-center whitespace-nowrap">
                          {isEditing ? (
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                disabled={savingStudentEdit || !editDraft.fullName.trim()}
                                onClick={() => void handleSaveStudentEdit(st)}
                                title="Lưu"
                                className="p-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white cursor-pointer"
                              >
                                <Check size={13} />
                              </button>
                              <button
                                type="button"
                                disabled={savingStudentEdit}
                                onClick={() => setEditingStudentId(null)}
                                title="Hủy"
                                className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600 cursor-pointer"
                              >
                                <X size={13} />
                              </button>
                            </div>
                          ) : (
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => startEditStudent(st)}
                                title="Chỉnh sửa thông tin bé"
                                className="p-1.5 rounded-lg text-slate-400 hover:text-orange-600 hover:bg-orange-50 cursor-pointer"
                              >
                                <Pencil size={13} />
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  if (window.confirm(`Xóa bé "${st.fullName}" khỏi danh sách lớp?`)) {
                                    void onDeleteStudent(st.id);
                                  }
                                }}
                                title="Xóa khỏi lớp"
                                className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 cursor-pointer"
                              >
                                <Trash2 size={13} />
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
