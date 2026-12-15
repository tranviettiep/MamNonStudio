import { z } from "zod";

export const SCHEMA_VERSION = "2.0" as const;

export const LessonFormatSchema = z.enum([
  "traditional_music",
  "traditional_literature",
  "traditional_letters",
  "traditional_art",
  "pe_vdcb",
  "math_4step",
  "steam_5e",
  "edp_5step",
  "life_skills",
]);
export type LessonFormat = z.infer<typeof LessonFormatSchema>;

export const TableModeSchema = z.enum(["2col", "4col"]);
export type TableMode = z.infer<typeof TableModeSchema>;

export const TemplateStyleSchema = z.enum(["mau_1", "mau_2"]);
export type TemplateStyle = z.infer<typeof TemplateStyleSchema>;

export const ThemeColorTokenSchema = z.enum([
  "orange",
  "sky",
  "pink",
  "violet",
  "emerald",
  "red",
  "green",
  "amber",
  "cyan",
  "rose",
  "teal",
  "slate",
]);
export type ThemeColorToken = z.infer<typeof ThemeColorTokenSchema>;

export const ThemeIconKeySchema = z.enum([
  "school",
  "child",
  "home",
  "briefcase",
  "paw",
  "sparkles",
  "trees",
  "traffic",
  "droplet",
  "flower",
  "backpack",
  "book",
]);
export type ThemeIconKey = z.infer<typeof ThemeIconKeySchema>;

const OptionalIsoDateSchema = z
  .string()
  .refine((v) => v === "" || /^\d{4}-\d{2}-\d{2}$/.test(v), "Ngày phải theo định dạng YYYY-MM-DD")
  .default("");

export const ClassProfileSchema = z.object({
  id: z.string().optional(),
  schemaVersion: z.string().default(SCHEMA_VERSION),
  schoolName: z.string().default("Trường Mầm non ..."),
  className: z.string().default("Lớp 5-6 tuổi A1"),
  teacherName: z.string().default(""),
  ageGroup: z.string().default("5-6 tuổi"),
  studentCount: z.number().int().min(1).max(60).default(28),
  schoolYear: z.string().default("2026 - 2027"),
  templateStyle: TemplateStyleSchema.default("mau_1"),
  principalSignatureTitle: z.string().default("TM. BAN GIÁM HIỆU"),
  gameBaseUrl: z.string().optional(),
});
export type ClassProfile = z.infer<typeof ClassProfileSchema>;

export const DEFAULT_CLASS_PROFILE: ClassProfile = ClassProfileSchema.parse({});

export const BreakWeekSchema = z.object({
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  label: z.string().default("Nghỉ lễ / Tết"),
});
export type BreakWeek = z.infer<typeof BreakWeekSchema>;

export const SchoolYearSchema = z.object({
  id: z.string(),
  name: z.string().default("2026 - 2027"),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  totalWeeks: z.number().int().min(1).max(42).default(35),
  breakWeeks: z.array(BreakWeekSchema).default([]),
  isActive: z.boolean().default(true),
  createdAt: z.string().optional(),
  updatedAt: z.string().optional(),
});
export type SchoolYear = z.infer<typeof SchoolYearSchema>;

export const PedagogyConfigSchema = z.object({
  focusGoal: z.string().default(""),
  methods: z.array(z.string()).default(["Quan sát", "Đàm thoại", "Trò chơi", "Thực hành trải nghiệm"]),
  detailLevel: z.enum(["co_ban", "chi_tiet", "rat_chi_tiet"]).default("rat_chi_tiet"),
  childLevel: z.enum(["chua_dong_deu", "trung_binh", "kha_nhanh"]).default("trung_binh"),
  differentiation: z.array(z.string()).default([]),
  modernIntegration: z.string().default("Không tích hợp thêm"),
  tools: z.array(z.string()).default([]),
  classNotes: z.string().default(""),
  specialRequests: z.string().default(""),
});
export type PedagogyConfig = z.infer<typeof PedagogyConfigSchema>;

const normalizedMultilineString = z
  .string()
  .transform((s) => s.replace(/\\r\\n/g, "\n").replace(/\\n/g, "\n"));

export const LessonStepSchema = z.object({
  id: z.string().optional(),
  stageTitle: z.string(),
  duration: z.string().optional(),
  teacherActivity: normalizedMultilineString,
  childActivity: normalizedMultilineString,
  guidingQuestions: normalizedMultilineString.optional(),
  situationHandling: normalizedMultilineString.optional(),
  editedByUser: z.boolean().optional(),
});
export type LessonStep = z.infer<typeof LessonStepSchema>;

export const QaFlagSchema = z.object({
  code: z.string(),
  severity: z.enum(["warning", "error"]),
  section: z.string(),
  message: z.string(),
  matchedText: z.string().optional(),
});
export type QaFlag = z.infer<typeof QaFlagSchema>;

export const LessonPlanSchema = z.object({
  schemaVersion: z.string().default(SCHEMA_VERSION),
  id: z.string(),
  dayId: z.string().optional(),
  themeName: z.string().default(""),
  branchName: z.string().default(""),
  topic: z.string(),
  domain: z.string(),
  activityType: z.string().default("Hoạt động học"),
  lessonFormat: LessonFormatSchema.default("math_4step"),
  ageGroup: z.string().default("5-6 tuổi"),
  date: OptionalIsoDateSchema.optional(),
  durationMinutes: z.number().int().min(10).max(90).default(30),
  location: z.string().default("Trong lớp"),
  tableMode: TableModeSchema.default("2col"),
  mtCodes: z.array(z.string()).default([]),
  pedagogy: PedagogyConfigSchema.optional(),
  objectives: z.object({
    knowledge: z.array(z.string()).default([]),
    skills: z.array(z.string()).default([]),
    attitude: z.array(z.string()).default([]),
    steamTags: z.array(z.string()).optional(),
    editedByUser: z.boolean().optional(),
  }),
  preparation: z.object({
    teacher: z.array(z.string()).default([]),
    children: z.array(z.string()).default([]),
    space: z.string().optional(),
    editedByUser: z.boolean().optional(),
  }),
  steps: z.array(LessonStepSchema).default([]),
  extensions: z
    .object({
      corners: z.string().optional(),
      outdoor: z.string().optional(),
      afternoon: z.string().optional(),
      parentCoordination: z.string().optional(),
      resources: z.array(z.string()).optional(),
    })
    .optional(),
  gameAttachment: z.record(z.string(), z.unknown()).optional(),
  qaFlags: z.array(QaFlagSchema).default([]),
  editedByUser: z.boolean().optional(),
  createdAt: z.string().optional(),
  updatedAt: z.string(),
});
export type LessonPlan = z.infer<typeof LessonPlanSchema>;

export const OutdoorContentSchema = z.object({
  code: z.string(),
  title: z.string(),
  appliedDays: z.string().default(""),
  activeGame: z.string().default(""),
  freePlay: z.string().default("Chơi tự do với đồ chơi ngoài trời"),
  goal: z.string().default(""),
  preparation: z.string().default(""),
  steps: z.string().default(""),
  editedByUser: z.boolean().optional(),
});
export type OutdoorContent = z.infer<typeof OutdoorContentSchema>;

export const CornerActivitySchema = z.object({
  cornerName: z.string(),
  content: z.string(),
  goal: z.string().default(""),
  preparation: z.string().default(""),
  howToPlay: z.string().default(""),
  editedByUser: z.boolean().optional(),
});
export type CornerActivity = z.infer<typeof CornerActivitySchema>;

export const DayDiarySchema = z.object({
  attendance: z.string().default(""),
  absentCount: z.string().default(""),
  absentReason: z.string().default(""),
  healthStatus: z.string().default(""),
  emotionBehavior: z.string().default(""),
  knowledgeSkills: z.string().default(""),
  editedByUser: z.boolean().optional(),
});
export type DayDiary = z.infer<typeof DayDiarySchema>;

export const DayLearningActivitySchema = z.object({
  lessonId: z.string().optional(),
  domain: z.string().default("Phát triển nhận thức"),
  topic: z.string().default(""),
  lessonFormat: LessonFormatSchema.optional(),
  mtCodes: z.array(z.string()).default([]),
});
export type DayLearningActivity = z.infer<typeof DayLearningActivitySchema>;

export const DayPlanSchema = z.object({
  id: z.string(),
  weekId: z.string().optional(),
  dayOfWeek: z.number().int().min(2).max(6),
  date: OptionalIsoDateSchema,
  isHoliday: z.boolean().default(false),
  eventLabel: z.string().default(""),
  useWeeklyGreetingExercise: z.boolean().default(true),
  greetingAndExercise: z.string().default(""),
  learningActivity: DayLearningActivitySchema.default({}),
  useWeeklyCorners: z.boolean().default(true),
  cornersNote: z.string().default("Theo tuần"),
  outdoorRefCode: z.string().default("ND1"),
  outdoorSummary: z.string().default(""),
  outdoorDetail: z.string().default(""),
  afternoonActivity: z.string().default(""),
  includeWeekendReview: z.boolean().default(false),
  diary: DayDiarySchema.default({}),
  editedByUser: z.boolean().optional(),
});
export type DayPlan = z.infer<typeof DayPlanSchema>;

export const DEFAULT_WEEKEND_REVIEW =
  '1. Ổn định trẻ: Cả lớp hát bài "Cả tuần đều ngoan".\n' +
  "2. Tổ chức nhận xét: Trẻ nhắc tiêu chuẩn bé ngoan; từng tổ nhận xét cá nhân và nhận xét bạn; cô nhận xét chung, mời trẻ nhận cờ và so sánh số cờ các tổ.\n" +
  '3. Kết thúc: Cô nêu tiêu chuẩn bé ngoan tuần tới, cả lớp hát bài "Hoa bé ngoan".';

export const WeekPlanSchema = z.object({
  schemaVersion: z.string().default(SCHEMA_VERSION),
  id: z.string(),
  themeId: z.string().optional(),
  themeName: z.string().default(""),
  branchName: z.string().default(""),
  weekNumber: z.number().int().min(1).max(42).default(1),
  weekInTheme: z.number().int().min(1).max(12).default(1),
  startDate: OptionalIsoDateSchema,
  endDate: OptionalIsoDateSchema,
  ageGroup: z.string().default("5-6 tuổi"),
  templateStyle: TemplateStyleSchema.default("mau_1"),
  greetingAndChat: z.string().default(""),
  morningExercise: z.string().default(""),
  mealSleepHygiene: z
    .string()
    .default(
      "- Rèn kỹ năng rửa tay bằng xà phòng trước khi ăn, sau khi đi vệ sinh và khi tay bẩn.\n- Nhắc trẻ nói lời mời lễ phép trước bữa ăn, ăn uống gọn gàng, ngủ đúng giờ.",
    ),
  dismissalNote: z
    .string()
    .default("- Nhắc trẻ cất đồ chơi gọn gàng, kiểm tra tư trang, chào cô và ông bà bố mẹ ra về."),
  weekendReviewTemplate: z.string().default(DEFAULT_WEEKEND_REVIEW),
  outdoorContents: z.array(OutdoorContentSchema).default([]),
  cornerActivities: z.array(CornerActivitySchema).default([]),
  icons: z.array(z.string()).default([]),
  days: z.array(DayPlanSchema).default([]),
  qaFlags: z.array(QaFlagSchema).default([]),
  editedByUser: z.boolean().optional(),
  createdAt: z.string().optional(),
  updatedAt: z.string(),
});
export type WeekPlan = z.infer<typeof WeekPlanSchema>;

export const ThemeBranchSchema = z.object({
  id: z.string(),
  weekNumber: z.number().int().min(1).max(42),
  branchName: z.string(),
  startDate: OptionalIsoDateSchema,
  endDate: OptionalIsoDateSchema,
  weekId: z.string().optional(),
  notes: z.string().default(""),
});
export type ThemeBranch = z.infer<typeof ThemeBranchSchema>;

export const ThemeGoalRowSchema = z.object({
  id: z.string(),
  domain: z.string(),
  mtCode: z.string().default(""),
  objective: z.string(),
  content: z.string().default(""),
  educationalActivity: z.string().default(""),
  editedByUser: z.boolean().optional(),
});
export type ThemeGoalRow = z.infer<typeof ThemeGoalRowSchema>;

export const ThemePreparationSchema = z.object({
  inClass: z.array(z.string()).default([]),
  outOfClass: z.array(z.string()).default([]),
  classroomDecoration: z.array(z.string()).default([]),
  parentCoordination: z.array(z.string()).default([]),
  editedByUser: z.boolean().optional(),
});
export type ThemePreparation = z.infer<typeof ThemePreparationSchema>;

export const ThemePlanSchema = z.object({
  schemaVersion: z.string().default(SCHEMA_VERSION),
  id: z.string(),
  schoolYearId: z.string().optional(),
  themeName: z.string(),
  ageGroup: z.string().default("5-6 tuổi"),
  weekCount: z.number().int().min(1).max(12).default(3),
  orderIndex: z.number().int().nullable().default(null),
  overrideStartDate: OptionalIsoDateSchema.optional(),
  startDate: OptionalIsoDateSchema,
  endDate: OptionalIsoDateSchema,
  colorToken: ThemeColorTokenSchema.default("amber"),
  iconKey: ThemeIconKeySchema.default("school"),
  branches: z.array(ThemeBranchSchema).default([]),
  goals: z.array(ThemeGoalRowSchema).default([]),
  preparation: ThemePreparationSchema.default({}),
  qaFlags: z.array(QaFlagSchema).default([]),
  editedByUser: z.boolean().optional(),
  createdAt: z.string().optional(),
  updatedAt: z.string(),
});
export type ThemePlan = z.infer<typeof ThemePlanSchema>;

export const AiRequestModeSchema = z.enum([
  "create_lesson",
  "revise_lesson",
  "create_week",
  "create_theme",
  "create_game",
  "create_slide",
  "create_worksheet",
  "audit_file",
]);
export type AiRequestMode = z.infer<typeof AiRequestModeSchema>;

export const AiRequestSchema = z.object({
  id: z.string(),
  mode: AiRequestModeSchema,
  status: z.enum(["pending", "processing", "done", "failed"]).default("pending"),
  targetLessonId: z.string().nullable().optional(),
  targetWeekId: z.string().nullable().optional(),
  targetThemeId: z.string().nullable().optional(),
  targetDayId: z.string().nullable().optional(),
  payload: z.record(z.string(), z.unknown()).default({}),
  resultSummary: z.string().nullable().optional(),
  createdAt: z.string(),
  updatedAt: z.string().optional(),
});
export type AiRequest = z.infer<typeof AiRequestSchema>;

export const TeachingAssetTypeSchema = z.enum([
  "game",
  "slide_html",
  "worksheet",
  "uploaded_file",
]);
export type TeachingAssetType = z.infer<typeof TeachingAssetTypeSchema>;

export const TeachingAssetSchema = z.object({
  id: z.string(),
  lessonId: z.string().nullable().optional(),
  dayPlanId: z.string().nullable().optional(),
  assetType: TeachingAssetTypeSchema,
  title: z.string(),
  payload: z.record(z.string(), z.unknown()).default({}),
  storagePath: z.string().nullable().optional(),
  mimeType: z.string().nullable().optional(),
  fileSizeBytes: z.number().nullable().optional(),
  createdAt: z.string().optional(),
  updatedAt: z.string().optional(),
});
export type TeachingAsset = z.infer<typeof TeachingAssetSchema>;

// === Phase 3: Students, Attendance & Child Assessments ===

export const StudentGenderSchema = z.enum(["nam", "nu", "khac"]);
export type StudentGender = z.infer<typeof StudentGenderSchema>;

export const StudentSchema = z.object({
  id: z.string(),
  schoolYearId: z.string().nullable().optional(),
  fullName: z.string().min(1),
  nickname: z.string().default(""),
  birthDate: OptionalIsoDateSchema.optional(),
  gender: StudentGenderSchema.default("khac"),
  parentName: z.string().default(""),
  parentPhone: z.string().default(""),
  fatherName: z.string().optional(),
  fatherPhone: z.string().optional(),
  motherName: z.string().optional(),
  motherPhone: z.string().optional(),
  address: z.string().optional(),
  notes: z.string().default(""),
  isActive: z.boolean().default(true),
  sortOrder: z.number().int().default(0),
  createdAt: z.string().optional(),
  updatedAt: z.string().optional(),
});
export type Student = z.infer<typeof StudentSchema>;

export const AttendanceStatusSchema = z.enum([
  "present",
  "absent_excused",
  "absent_unexcused",
]);
export type AttendanceStatus = z.infer<typeof AttendanceStatusSchema>;

export const AttendanceRecordSchema = z.object({
  id: z.string(),
  studentId: z.string(),
  dayPlanId: z.string().nullable().optional(),
  attendanceDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  status: AttendanceStatusSchema.default("present"),
  reason: z.string().default(""),
  healthNote: z.string().default(""),
  updatedAt: z.string().optional(),
});
export type AttendanceRecord = z.infer<typeof AttendanceRecordSchema>;

export const AssessmentRatingSchema = z.enum(["achieved", "in_progress", "needs_support"]);
export type AssessmentRating = z.infer<typeof AssessmentRatingSchema>;

export const StudentAssessmentSchema = z.object({
  id: z.string(),
  studentId: z.string(),
  assessmentType: z.enum(["daily", "theme"]),
  themeId: z.string().nullable().optional(),
  dayPlanId: z.string().nullable().optional(),
  assessmentDate: OptionalIsoDateSchema.optional(),
  goalId: z.string().default(""),
  domain: z.string().default(""),
  mtCode: z.string().default(""),
  rating: AssessmentRatingSchema.default("achieved"),
  comment: z.string().default(""),
  updatedAt: z.string().optional(),
});
export type StudentAssessment = z.infer<typeof StudentAssessmentSchema>;

// === Phase 4: Monthly Meal Attendance & Periodic Health Checks ===

export const MonthlyMealCalendarSchema = z.object({
  id: z.string().optional(),
  schoolYearId: z.string().nullable().optional(),
  yearMonth: z.string().regex(/^\d{4}-\d{2}$/),
  excludedDates: z.array(z.string()).default([]),
  note: z.string().default(""),
  updatedAt: z.string().optional(),
});
export type MonthlyMealCalendar = z.infer<typeof MonthlyMealCalendarSchema>;

export const WeightStatusSchema = z.enum(["normal", "underweight", "none"]);
export type WeightStatus = z.infer<typeof WeightStatusSchema>;

export const HeightStatusSchema = z.enum(["normal", "stunted", "none"]);
export type HeightStatus = z.infer<typeof HeightStatusSchema>;

export const BmiStatusSchema = z.enum([
  "severely_wasted",
  "wasted",
  "normal",
  "risk_overweight",
  "overweight",
  "obese",
  "none",
]);
export type BmiStatus = z.infer<typeof BmiStatusSchema>;

export const HealthCheckRoundSchema = z.object({
  id: z.string(),
  schoolYearId: z.string().nullable().optional(),
  roundNumber: z.number().int().min(1).max(12).default(1),
  title: z.string().default(""),
  checkDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  authorityName: z.string().default(""),
  campusName: z.string().default(""),
  locationName: z.string().default(""),
  principalName: z.string().default(""),
  createdAt: z.string().optional(),
  updatedAt: z.string().optional(),
});
export type HealthCheckRound = z.infer<typeof HealthCheckRoundSchema>;

export const HealthMeasurementSchema = z.object({
  id: z.string().optional(),
  roundId: z.string(),
  studentId: z.string(),
  weightKg: z.number().nullable().optional(),
  heightCm: z.number().nullable().optional(),
  weightStatus: WeightStatusSchema.default("normal"),
  heightStatus: HeightStatusSchema.default("normal"),
  bmiStatus: BmiStatusSchema.default("normal"),
  manualOverride: z.boolean().default(false),
  note: z.string().default(""),
  updatedAt: z.string().optional(),
});
export type HealthMeasurement = z.infer<typeof HealthMeasurementSchema>;

// === Date & Vietnamese formatting helpers ===

export function dayOfWeekLabel(dayOfWeek: number): string {
  const map: Record<number, string> = {
    2: "Thứ hai",
    3: "Thứ ba",
    4: "Thứ tư",
    5: "Thứ năm",
    6: "Thứ sáu",
  };
  return map[dayOfWeek] || `Thứ ${dayOfWeek}`;
}

export function dayOfWeekShortLabel(dayOfWeek: number): string {
  return `T${dayOfWeek}`;
}

export function addDaysIso(isoDate: string, offsetDays: number): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + offsetDays));
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(dt.getUTCDate()).padStart(2, "0");
  return `${yy}-${mm}-${dd}`;
}

export function formatShortVnDate(isoDate?: string): string {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return "";
  const [y, m, d] = isoDate.split("-");
  return `${d}/${m}/${y}`;
}

export function formatCompactVnDate(isoDate?: string): string {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return "";
  const [, m, d] = isoDate.split("-");
  return `${d}/${m}`;
}

export function formatVietnameseDate(isoDate?: string): string {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) {
    return "";
  }
  const [y, m, d] = isoDate.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const weekdays = [
    "Chủ nhật",
    "Thứ hai",
    "Thứ ba",
    "Thứ tư",
    "Thứ năm",
    "Thứ sáu",
    "Thứ bảy",
  ];
  const dayName = weekdays[dt.getUTCDay()];
  const dd = String(d).padStart(2, "0");
  const mm = String(m).padStart(2, "0");
  return `${dayName}, ngày ${dd} tháng ${mm} năm ${y}`;
}
