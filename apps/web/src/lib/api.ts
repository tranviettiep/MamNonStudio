import {
  auditLessonPlan,
  auditThemePlan,
  auditWeekPlan,
  computeScheduledThemeDates,
  DEFAULT_CLASS_PROFILE,
  DEFAULT_WEEKEND_REVIEW,
  STANDARD_35_WEEK_THEMES,
  type AiRequestMode,
  type BreakWeek,
  type ClassProfile,
  type DayPlan,
  type LessonFormat,
  type LessonPlan,
  type SchoolYear,
  type ThemeColorToken,
  type ThemeIconKey,
  type ThemePlan,
  type WeekPlan,
} from "@mamnonstudio/shared";
import { supabase } from "./supabase";

export interface WorkspaceData {
  profile: ClassProfile;
  schoolYear: SchoolYear | null;
  themes: ThemePlan[];
  weeks: WeekPlan[];
  lessons: LessonPlan[];
}

const DEFAULT_DOMAINS: Array<{ dow: number; domain: string; format: LessonFormat }> = [
  { dow: 2, domain: "Phát triển thẩm mỹ", format: "traditional_music" },
  { dow: 3, domain: "Phát triển nhận thức", format: "steam_5e" },
  { dow: 4, domain: "Phát triển thể chất", format: "pe_vdcb" },
  { dow: 5, domain: "Phát triển nhận thức", format: "math_4step" },
  { dow: 6, domain: "Phát triển ngôn ngữ", format: "traditional_literature" },
];

// === Row mappers ===

function mapProfile(row: Record<string, unknown> | null): ClassProfile {
  if (!row) return { ...DEFAULT_CLASS_PROFILE };
  return {
    id: String(row.id ?? ""),
    schemaVersion: "2.0",
    schoolName: String(row.school_name ?? DEFAULT_CLASS_PROFILE.schoolName),
    className: String(row.class_name ?? DEFAULT_CLASS_PROFILE.className),
    teacherName: String(row.teacher_name ?? ""),
    ageGroup: String(row.age_group ?? "5-6 tuổi"),
    studentCount: Number(row.student_count ?? 28),
    schoolYear: String(row.school_year ?? "2026 - 2027"),
    templateStyle: (row.template_style === "mau_2" ? "mau_2" : "mau_1"),
    principalSignatureTitle: String(row.principal_signature_title ?? "TM. BAN GIÁM HIỆU"),
    gameBaseUrl: row.game_base_url ? String(row.game_base_url) : undefined,
  };
}

function mapSchoolYear(row: Record<string, unknown>): SchoolYear {
  return {
    id: String(row.id),
    name: String(row.name ?? "2026 - 2027"),
    startDate: String(row.start_date ?? "2026-09-07"),
    totalWeeks: Number(row.total_weeks ?? 35),
    breakWeeks: Array.isArray(row.break_weeks) ? (row.break_weeks as BreakWeek[]) : [],
    isActive: Boolean(row.is_active ?? true),
    createdAt: row.created_at ? String(row.created_at) : undefined,
    updatedAt: row.updated_at ? String(row.updated_at) : undefined,
  };
}

function mapTheme(row: Record<string, unknown>): ThemePlan {
  return {
    schemaVersion: "2.0",
    id: String(row.id),
    schoolYearId: row.school_year_id ? String(row.school_year_id) : undefined,
    themeName: String(row.theme_name ?? ""),
    ageGroup: String(row.age_group ?? "5-6 tuổi"),
    weekCount: Number(row.week_count ?? 3),
    orderIndex: row.order_index === null || row.order_index === undefined ? null : Number(row.order_index),
    overrideStartDate: row.override_start_date ? String(row.override_start_date) : "",
    startDate: row.start_date ? String(row.start_date) : "",
    endDate: row.end_date ? String(row.end_date) : "",
    colorToken: (row.color_token as ThemeColorToken) || "amber",
    iconKey: (row.icon_key as ThemeIconKey) || "school",
    branches: Array.isArray(row.branches) ? (row.branches as ThemePlan["branches"]) : [],
    goals: Array.isArray(row.goals) ? (row.goals as ThemePlan["goals"]) : [],
    preparation: (row.preparation as ThemePlan["preparation"]) ?? {
      inClass: [],
      outOfClass: [],
      classroomDecoration: [],
      parentCoordination: [],
    },
    qaFlags: Array.isArray(row.qa_flags) ? (row.qa_flags as ThemePlan["qaFlags"]) : [],
    editedByUser: Boolean(row.edited_by_user),
    createdAt: row.created_at ? String(row.created_at) : undefined,
    updatedAt: String(row.updated_at ?? new Date().toISOString()),
  };
}

function mapDay(row: Record<string, unknown>): DayPlan {
  const la = (row.learning_activity as Record<string, unknown>) ?? {};
  const diary = (row.diary as Record<string, unknown>) ?? {};
  return {
    id: String(row.id),
    weekId: String(row.week_id),
    dayOfWeek: Number(row.day_of_week ?? 2),
    date: row.date ? String(row.date) : "",
    isHoliday: Boolean(row.is_holiday),
    eventLabel: String(row.event_label ?? ""),
    useWeeklyGreetingExercise: row.use_weekly_greeting_exercise !== false,
    greetingAndExercise: String(row.greeting_and_exercise ?? ""),
    learningActivity: {
      lessonId: la.lessonId ? String(la.lessonId) : undefined,
      domain: String(la.domain ?? "Phát triển nhận thức"),
      topic: String(la.topic ?? ""),
      lessonFormat: la.lessonFormat as LessonFormat | undefined,
      mtCodes: Array.isArray(la.mtCodes) ? (la.mtCodes as string[]) : [],
    },
    useWeeklyCorners: row.use_weekly_corners !== false,
    cornersNote: String(row.corners_note ?? "Theo tuần"),
    outdoorRefCode: String(row.outdoor_ref_code ?? "ND1"),
    outdoorSummary: String(row.outdoor_summary ?? ""),
    outdoorDetail: String(row.outdoor_detail ?? ""),
    afternoonActivity: String(row.afternoon_activity ?? ""),
    includeWeekendReview: Boolean(row.include_weekend_review),
    diary: {
      attendance: String(diary.attendance ?? ""),
      absentCount: String(diary.absentCount ?? ""),
      absentReason: String(diary.absentReason ?? ""),
      healthStatus: String(diary.healthStatus ?? ""),
      emotionBehavior: String(diary.emotionBehavior ?? ""),
      knowledgeSkills: String(diary.knowledgeSkills ?? ""),
      editedByUser: Boolean(diary.editedByUser),
    },
    editedByUser: Boolean(row.edited_by_user),
  };
}

function mapWeek(row: Record<string, unknown>, days: DayPlan[]): WeekPlan {
  return {
    schemaVersion: "2.0",
    id: String(row.id),
    themeId: row.theme_id ? String(row.theme_id) : undefined,
    themeName: String(row.theme_name ?? ""),
    branchName: String(row.branch_name ?? ""),
    weekNumber: Number(row.week_number ?? 1),
    weekInTheme: Number(row.week_in_theme ?? 1),
    startDate: row.start_date ? String(row.start_date) : "",
    endDate: row.end_date ? String(row.end_date) : "",
    ageGroup: String(row.age_group ?? "5-6 tuổi"),
    templateStyle: row.template_style === "mau_2" ? "mau_2" : "mau_1",
    greetingAndChat: String(row.greeting_and_chat ?? ""),
    morningExercise: String(row.morning_exercise ?? ""),
    mealSleepHygiene: String(row.meal_sleep_hygiene ?? ""),
    dismissalNote: String(row.dismissal_note ?? ""),
    weekendReviewTemplate: String(row.weekend_review_template ?? DEFAULT_WEEKEND_REVIEW),
    outdoorContents: Array.isArray(row.outdoor_contents)
      ? (row.outdoor_contents as WeekPlan["outdoorContents"])
      : [],
    cornerActivities: Array.isArray(row.corner_activities)
      ? (row.corner_activities as WeekPlan["cornerActivities"])
      : [],
    icons: Array.isArray(row.icons) ? (row.icons as string[]) : [],
    days: days.sort((a, b) => a.dayOfWeek - b.dayOfWeek),
    qaFlags: Array.isArray(row.qa_flags) ? (row.qa_flags as WeekPlan["qaFlags"]) : [],
    editedByUser: Boolean(row.edited_by_user),
    createdAt: row.created_at ? String(row.created_at) : undefined,
    updatedAt: String(row.updated_at ?? new Date().toISOString()),
  };
}

function mapLesson(row: Record<string, unknown>): LessonPlan {
  return {
    schemaVersion: "2.0",
    id: String(row.id),
    dayId: row.day_plan_id ? String(row.day_plan_id) : undefined,
    themeName: String(row.theme_name ?? ""),
    branchName: String(row.branch_name ?? ""),
    topic: String(row.topic ?? ""),
    domain: String(row.domain ?? "Phát triển nhận thức"),
    activityType: String(row.activity_type ?? "Hoạt động học"),
    lessonFormat: (row.lesson_format as LessonFormat) || "math_4step",
    ageGroup: String(row.age_group ?? "5-6 tuổi"),
    date: row.date ? String(row.date) : "",
    durationMinutes: Number(row.duration_minutes ?? 30),
    location: String(row.location ?? "Trong lớp"),
    tableMode: row.table_mode === "4col" ? "4col" : "2col",
    mtCodes: Array.isArray(row.mt_codes) ? (row.mt_codes as string[]) : [],
    pedagogy: (row.pedagogy as LessonPlan["pedagogy"]) ?? undefined,
    objectives: (row.objectives as LessonPlan["objectives"]) ?? {
      knowledge: [],
      skills: [],
      attitude: [],
    },
    preparation: (row.preparation as LessonPlan["preparation"]) ?? {
      teacher: [],
      children: [],
    },
    steps: Array.isArray(row.steps) ? (row.steps as LessonPlan["steps"]) : [],
    extensions: (row.extensions as LessonPlan["extensions"]) ?? undefined,
    gameAttachment: (row.game_attachment as Record<string, unknown>) ?? undefined,
    qaFlags: Array.isArray(row.qa_flags) ? (row.qa_flags as LessonPlan["qaFlags"]) : [],
    editedByUser: Boolean(row.edited_by_user),
    createdAt: row.created_at ? String(row.created_at) : undefined,
    updatedAt: String(row.updated_at ?? new Date().toISOString()),
  };
}

// === Core Queries ===

export async function loadWorkspace(userId: string): Promise<WorkspaceData> {
  const [profileRes, yearRes, themesRes, weeksRes, daysRes, lessonsRes] = await Promise.all([
    supabase.from("class_profiles").select("*").eq("user_id", userId).maybeSingle(),
    supabase
      .from("school_years")
      .select("*")
      .eq("user_id", userId)
      .order("is_active", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
    supabase
      .from("themes")
      .select("*")
      .eq("user_id", userId)
      .order("order_index", { ascending: true, nullsFirst: false })
      .order("created_at", { ascending: true }),
    supabase
      .from("weeks")
      .select("*")
      .eq("user_id", userId)
      .order("week_number", { ascending: true }),
    supabase
      .from("day_plans")
      .select("*")
      .eq("user_id", userId)
      .order("day_of_week", { ascending: true }),
    supabase
      .from("lessons")
      .select("*")
      .eq("user_id", userId)
      .order("updated_at", { ascending: false }),
  ]);

  if (themesRes.error) throw themesRes.error;
  if (weeksRes.error) throw weeksRes.error;
  if (daysRes.error) throw daysRes.error;
  if (lessonsRes.error) throw lessonsRes.error;

  const daysByWeek = new Map<string, DayPlan[]>();
  for (const row of (daysRes.data ?? []) as Record<string, unknown>[]) {
    const day = mapDay(row);
    const list = daysByWeek.get(day.weekId || "") ?? [];
    list.push(day);
    daysByWeek.set(day.weekId || "", list);
  }

  return {
    profile: mapProfile((profileRes.data as Record<string, unknown> | null) ?? null),
    schoolYear: yearRes.data ? mapSchoolYear(yearRes.data as Record<string, unknown>) : null,
    themes: ((themesRes.data ?? []) as Record<string, unknown>[]).map(mapTheme),
    weeks: ((weeksRes.data ?? []) as Record<string, unknown>[]).map((w) =>
      mapWeek(w, daysByWeek.get(String(w.id)) ?? []),
    ),
    lessons: ((lessonsRes.data ?? []) as Record<string, unknown>[]).map(mapLesson),
  };
}

// === Profile & School Year ===

export async function saveProfile(userId: string, profile: ClassProfile): Promise<void> {
  const { error } = await supabase.from("class_profiles").upsert(
    {
      user_id: userId,
      school_name: profile.schoolName,
      class_name: profile.className,
      teacher_name: profile.teacherName,
      age_group: profile.ageGroup,
      student_count: profile.studentCount,
      school_year: profile.schoolYear,
      template_style: profile.templateStyle,
      principal_signature_title: profile.principalSignatureTitle,
      game_base_url: profile.gameBaseUrl ?? null,
    },
    { onConflict: "user_id" },
  );
  if (error) throw error;
}

export async function saveSchoolYearAndRecalculate(
  userId: string,
  schoolYear: SchoolYear,
  themes: ThemePlan[],
  weeks: WeekPlan[],
): Promise<void> {
  const { error } = await supabase
    .from("school_years")
    .update({
      name: schoolYear.name,
      start_date: schoolYear.startDate,
      total_weeks: schoolYear.totalWeeks,
      break_weeks: schoolYear.breakWeeks,
    })
    .eq("id", schoolYear.id)
    .eq("user_id", userId);
  if (error) throw error;

  await recalculateAllScheduledDates(userId, schoolYear, themes, weeks);
}

/**
 * Tự động tính lại ngày bắt đầu/kết thúc cho toàn bộ Chủ đề, Tuần và 5 Ngày (T2-T6)
 * của các chủ đề đang gắn trong lịch năm học 35 tuần.
 */
export async function recalculateAllScheduledDates(
  userId: string,
  schoolYear: SchoolYear,
  themes: ThemePlan[],
  weeks: WeekPlan[],
): Promise<void> {
  const computed = computeScheduledThemeDates(schoolYear, themes);

  for (const theme of themes) {
    const schedule = computed.get(theme.id);
    const themeWeeks = weeks
      .filter((w) => w.themeId === theme.id)
      .sort((a, b) => a.weekInTheme - b.weekInTheme);

    if (!schedule) {
      // Unscheduled theme: clear calendar dates while keeping order_index = null
      await supabase
        .from("themes")
        .update({ start_date: null, end_date: null })
        .eq("id", theme.id)
        .eq("user_id", userId);

      for (const w of themeWeeks) {
        await supabase
          .from("weeks")
          .update({ start_date: null, end_date: null })
          .eq("id", w.id)
          .eq("user_id", userId);
        await supabase
          .from("day_plans")
          .update({ date: null })
          .eq("week_id", w.id)
          .eq("user_id", userId);
      }
      continue;
    }

    const updatedBranches = themeWeeks.map((w, idx) => {
      const slot = schedule.weekSlots[idx];
      return {
        id: w.id,
        weekNumber: slot?.academicWeekNumber ?? w.weekNumber,
        branchName: w.branchName,
        startDate: slot?.startDate ?? "",
        endDate: slot?.endDate ?? "",
        weekId: w.id,
        notes: "",
      };
    });

    await supabase
      .from("themes")
      .update({
        start_date: schedule.startDate,
        end_date: schedule.endDate,
        branches: updatedBranches,
      })
      .eq("id", theme.id)
      .eq("user_id", userId);

    for (let idx = 0; idx < themeWeeks.length; idx += 1) {
      const w = themeWeeks[idx];
      const slot = schedule.weekSlots[idx];
      if (!slot) continue;

      await supabase
        .from("weeks")
        .update({
          week_number: slot.academicWeekNumber,
          start_date: slot.startDate,
          end_date: slot.endDate,
        })
        .eq("id", w.id)
        .eq("user_id", userId);

      for (let dIdx = 0; dIdx < 5; dIdx += 1) {
        const dow = dIdx + 2;
        await supabase
          .from("day_plans")
          .update({ date: slot.dayDates[dIdx] })
          .eq("week_id", w.id)
          .eq("day_of_week", dow)
          .eq("user_id", userId);
      }
    }
  }
}

/**
 * Khởi tạo nhanh trọn khung 11 chủ đề chuẩn năm học (35 tuần, T9 -> hết T5).
 */
export async function seedStandard35WeekYear(
  userId: string,
  profile: ClassProfile,
  startDate = "2026-09-07",
  yearName = "2026 - 2027",
): Promise<void> {
  await saveProfile(userId, { ...profile, schoolYear: yearName });

  const defaultBreaks: BreakWeek[] = [
    { startDate: "2027-02-01", label: "Nghỉ Tết Nguyên Đán (Tuần 1)" },
    { startDate: "2027-02-08", label: "Nghỉ Tết Nguyên Đán (Tuần 2)" },
  ];

  const { data: yearRow, error: yearErr } = await supabase
    .from("school_years")
    .insert({
      user_id: userId,
      name: yearName,
      start_date: startDate,
      total_weeks: 35,
      break_weeks: defaultBreaks,
      is_active: true,
    })
    .select("*")
    .single();
  if (yearErr) throw yearErr;

  const schoolYear = mapSchoolYear(yearRow as Record<string, unknown>);

  // Pre-compute slots for all 11 standard themes
  const pseudoThemes = STANDARD_35_WEEK_THEMES.map((t, idx) => ({
    id: String(idx),
    weekCount: t.weekCount,
    orderIndex: idx + 1,
  }));
  const scheduleMap = computeScheduledThemeDates(schoolYear, pseudoThemes);

  for (let idx = 0; idx < STANDARD_35_WEEK_THEMES.length; idx += 1) {
    const seed = STANDARD_35_WEEK_THEMES[idx];
    const schedule = scheduleMap.get(String(idx));

    const { data: themeRow, error: tErr } = await supabase
      .from("themes")
      .insert({
        user_id: userId,
        school_year_id: schoolYear.id,
        theme_name: seed.themeName,
        age_group: profile.ageGroup,
        week_count: seed.weekCount,
        order_index: idx + 1,
        start_date: schedule?.startDate ?? null,
        end_date: schedule?.endDate ?? null,
        color_token: seed.colorToken,
        icon_key: seed.iconKey,
        goals: [
          "Phát triển thể chất",
          "Phát triển nhận thức",
          "Phát triển ngôn ngữ",
          "Phát triển tình cảm và kỹ năng xã hội",
          "Phát triển thẩm mỹ",
        ].map((domain, gIdx) => ({
          id: `g_${idx}_${gIdx}`,
          domain,
          mtCode: "",
          objective: "",
          content: "",
          educationalActivity: "",
        })),
      })
      .select("*")
      .single();
    if (tErr) throw tErr;

    const themeId = String((themeRow as Record<string, unknown>).id);
    const weekRowsToInsert = seed.branches.map((branch, bIdx) => {
      const slot = schedule?.weekSlots[bIdx];
      return {
        user_id: userId,
        theme_id: themeId,
        theme_name: seed.themeName,
        branch_name: branch.branchName,
        week_number: slot?.academicWeekNumber ?? bIdx + 1,
        week_in_theme: bIdx + 1,
        start_date: slot?.startDate ?? null,
        end_date: slot?.endDate ?? null,
        age_group: profile.ageGroup,
        template_style: profile.templateStyle,
        icons: branch.icons,
        greeting_and_chat:
          "- Đón trẻ niềm nở, trao đổi nhanh với phụ huynh về sức khỏe của trẻ.\n- Trò chuyện cùng trẻ về chủ đề nhánh trong tuần.",
        morning_exercise:
          "* Khởi động: Đi các kiểu theo nhạc.\n* Trọng động: Hô hấp – Tay vai – Bụng – Chân – Bật.\n* Hồi tĩnh: Đi nhẹ nhàng hít thở sâu.",
        outdoor_contents: [
          { code: "ND1", title: "Quan sát có mục đích 1", appliedDays: "Thứ 2, Thứ 6", activeGame: "", freePlay: "Chơi tự do" },
          { code: "ND2", title: "Quan sát / Trải nghiệm 2", appliedDays: "Thứ 3, Thứ 5", activeGame: "", freePlay: "Chơi tự do" },
          { code: "ND3", title: "Trải nghiệm ngoài trời 3", appliedDays: "Thứ 4", activeGame: "", freePlay: "Chơi tự do" },
        ],
        corner_activities: [
          { cornerName: "1. Góc phân vai", content: "", goal: "", preparation: "", howToPlay: "" },
          { cornerName: "2. Góc xây dựng", content: "", goal: "", preparation: "", howToPlay: "" },
          { cornerName: "3. Góc học tập", content: "", goal: "", preparation: "", howToPlay: "" },
          { cornerName: "4. Góc nghệ thuật", content: "", goal: "", preparation: "", howToPlay: "" },
          { cornerName: "5. Góc thiên nhiên", content: "", goal: "", preparation: "", howToPlay: "" },
        ],
      };
    });

    const { data: insertedWeeks, error: wErr } = await supabase
      .from("weeks")
      .insert(weekRowsToInsert)
      .select("id, week_in_theme, start_date");
    if (wErr) throw wErr;

    const allDays: Record<string, unknown>[] = [];
    for (const wRow of (insertedWeeks ?? []) as Array<{ id: string; week_in_theme: number }>) {
      const slot = schedule?.weekSlots[wRow.week_in_theme - 1];
      DEFAULT_DOMAINS.forEach((def, dIdx) => {
        allDays.push({
          user_id: userId,
          week_id: wRow.id,
          day_of_week: def.dow,
          date: slot?.dayDates[dIdx] ?? null,
          learning_activity: {
            domain: def.domain,
            topic: "",
            lessonFormat: def.format,
            mtCodes: [],
          },
          outdoor_ref_code: dIdx === 0 || dIdx === 4 ? "ND1" : dIdx === 2 ? "ND3" : "ND2",
          include_weekend_review: def.dow === 6,
          diary: {},
        });
      });
    }

    if (allDays.length > 0) {
      const { error: dErr } = await supabase.from("day_plans").insert(allDays);
      if (dErr) throw dErr;
    }
  }
}

// === Theme CRUD & Scheduling ===

export async function createTheme(params: {
  userId: string;
  schoolYear: SchoolYear | null;
  profile: ClassProfile;
  themeName: string;
  weekCount: number;
  colorToken: ThemeColorToken;
  iconKey: ThemeIconKey;
  scheduled: boolean;
  existingThemes: ThemePlan[];
  existingWeeks: WeekPlan[];
}): Promise<string> {
  const scheduledThemes = params.existingThemes.filter((t) => t.orderIndex !== null);
  const nextOrder = params.scheduled
    ? Math.max(0, ...scheduledThemes.map((t) => t.orderIndex ?? 0)) + 1
    : null;

  const { data: themeRow, error: tErr } = await supabase
    .from("themes")
    .insert({
      user_id: params.userId,
      school_year_id: params.schoolYear?.id ?? null,
      theme_name: params.themeName,
      age_group: params.profile.ageGroup,
      week_count: params.weekCount,
      order_index: nextOrder,
      color_token: params.colorToken,
      icon_key: params.iconKey,
      goals: [
        "Phát triển thể chất",
        "Phát triển nhận thức",
        "Phát triển ngôn ngữ",
        "Phát triển tình cảm và kỹ năng xã hội",
        "Phát triển thẩm mỹ",
      ].map((domain, idx) => ({
        id: `g_${Date.now()}_${idx}`,
        domain,
        mtCode: "",
        objective: "",
        content: "",
        educationalActivity: "",
      })),
    })
    .select("*")
    .single();
  if (tErr) throw tErr;

  const newTheme = mapTheme(themeRow as Record<string, unknown>);
  const weekPayloads = Array.from({ length: params.weekCount }, (_, idx) => ({
    user_id: params.userId,
    theme_id: newTheme.id,
    theme_name: params.themeName,
    branch_name: `Chủ đề nhánh tuần ${idx + 1}`,
    week_number: idx + 1,
    week_in_theme: idx + 1,
    age_group: params.profile.ageGroup,
    template_style: params.profile.templateStyle,
  }));

  const { data: insertedWeeks, error: wErr } = await supabase
    .from("weeks")
    .insert(weekPayloads)
    .select("*");
  if (wErr) throw wErr;

  const dayPayloads: Record<string, unknown>[] = [];
  for (const w of (insertedWeeks ?? []) as Record<string, unknown>[]) {
    for (const def of DEFAULT_DOMAINS) {
      dayPayloads.push({
        user_id: params.userId,
        week_id: String(w.id),
        day_of_week: def.dow,
        learning_activity: {
          domain: def.domain,
          topic: "",
          lessonFormat: def.format,
          mtCodes: [],
        },
        outdoor_ref_code: def.dow === 4 ? "ND3" : def.dow === 3 || def.dow === 5 ? "ND2" : "ND1",
        include_weekend_review: def.dow === 6,
        diary: {},
      });
    }
  }

  if (dayPayloads.length > 0) {
    const { error: dErr } = await supabase.from("day_plans").insert(dayPayloads);
    if (dErr) throw dErr;
  }

  if (params.scheduled && params.schoolYear) {
    const fresh = await loadWorkspace(params.userId);
    if (fresh.schoolYear) {
      await recalculateAllScheduledDates(params.userId, fresh.schoolYear, fresh.themes, fresh.weeks);
    }
  }

  return newTheme.id;
}

export async function saveTheme(userId: string, theme: ThemePlan): Promise<void> {
  const qaFlags = auditThemePlan(theme);
  const { error } = await supabase
    .from("themes")
    .update({
      theme_name: theme.themeName,
      age_group: theme.ageGroup,
      week_count: theme.weekCount,
      order_index: theme.orderIndex,
      override_start_date: theme.overrideStartDate || null,
      color_token: theme.colorToken,
      icon_key: theme.iconKey,
      goals: theme.goals,
      preparation: theme.preparation,
      qa_flags: qaFlags,
      edited_by_user: true,
    })
    .eq("id", theme.id)
    .eq("user_id", userId);
  if (error) throw error;
}

export async function toggleThemeScheduled(
  userId: string,
  theme: ThemePlan,
  schedule: boolean,
  schoolYear: SchoolYear | null,
  themes: ThemePlan[],
  weeks: WeekPlan[],
): Promise<void> {
  const scheduled = themes.filter((t) => t.orderIndex !== null && t.id !== theme.id);
  const nextOrder = schedule
    ? Math.max(0, ...scheduled.map((t) => t.orderIndex ?? 0)) + 1
    : null;

  const { error } = await supabase
    .from("themes")
    .update({ order_index: nextOrder })
    .eq("id", theme.id)
    .eq("user_id", userId);
  if (error) throw error;

  if (schoolYear) {
    const updatedThemes = themes.map((t) =>
      t.id === theme.id ? { ...t, orderIndex: nextOrder } : t,
    );
    await recalculateAllScheduledDates(userId, schoolYear, updatedThemes, weeks);
  }
}

export async function reorderScheduledTheme(
  userId: string,
  themeId: string,
  direction: "up" | "down",
  schoolYear: SchoolYear | null,
  themes: ThemePlan[],
  weeks: WeekPlan[],
): Promise<void> {
  const scheduled = themes
    .filter((t) => t.orderIndex !== null)
    .sort((a, b) => (a.orderIndex ?? 999) - (b.orderIndex ?? 999));

  const index = scheduled.findIndex((t) => t.id === themeId);
  const swapIdx = direction === "up" ? index - 1 : index + 1;
  if (index < 0 || swapIdx < 0 || swapIdx >= scheduled.length) return;

  const reordered = [...scheduled];
  const [moved] = reordered.splice(index, 1);
  reordered.splice(swapIdx, 0, moved);

  await Promise.all(
    reordered.map((t, idx) =>
      supabase
        .from("themes")
        .update({ order_index: idx + 1 })
        .eq("id", t.id)
        .eq("user_id", userId),
    ),
  );

  if (schoolYear) {
    const orderMap = new Map(reordered.map((t, idx) => [t.id, idx + 1]));
    const updatedThemes = themes.map((t) =>
      orderMap.has(t.id) ? { ...t, orderIndex: orderMap.get(t.id)! } : t,
    );
    await recalculateAllScheduledDates(userId, schoolYear, updatedThemes, weeks);
  }
}

export async function deleteTheme(
  userId: string,
  themeId: string,
  schoolYear: SchoolYear | null,
  themes: ThemePlan[],
  weeks: WeekPlan[],
): Promise<void> {
  const { error } = await supabase.from("themes").delete().eq("id", themeId).eq("user_id", userId);
  if (error) throw error;

  if (schoolYear) {
    const remainingThemes = themes.filter((t) => t.id !== themeId);
    const remainingWeeks = weeks.filter((w) => w.themeId !== themeId);
    await recalculateAllScheduledDates(userId, schoolYear, remainingThemes, remainingWeeks);
  }
}

// === Week & Day CRUD ===

export async function saveWeek(userId: string, week: WeekPlan): Promise<void> {
  const qaFlags = auditWeekPlan(week);
  const { error } = await supabase
    .from("weeks")
    .update({
      branch_name: week.branchName,
      template_style: week.templateStyle,
      greeting_and_chat: week.greetingAndChat,
      morning_exercise: week.morningExercise,
      meal_sleep_hygiene: week.mealSleepHygiene,
      dismissal_note: week.dismissalNote,
      weekend_review_template: week.weekendReviewTemplate,
      outdoor_contents: week.outdoorContents,
      corner_activities: week.cornerActivities,
      qa_flags: qaFlags,
      edited_by_user: true,
    })
    .eq("id", week.id)
    .eq("user_id", userId);
  if (error) throw error;
}

export async function saveDayPlan(userId: string, day: DayPlan): Promise<void> {
  const { error } = await supabase
    .from("day_plans")
    .update({
      is_holiday: day.isHoliday,
      event_label: day.eventLabel,
      use_weekly_greeting_exercise: day.useWeeklyGreetingExercise,
      greeting_and_exercise: day.greetingAndExercise,
      learning_activity: day.learningActivity,
      use_weekly_corners: day.useWeeklyCorners,
      corners_note: day.cornersNote,
      outdoor_ref_code: day.outdoorRefCode,
      outdoor_summary: day.outdoorSummary,
      outdoor_detail: day.outdoorDetail,
      afternoon_activity: day.afternoonActivity,
      include_weekend_review: day.includeWeekendReview,
      diary: day.diary,
      edited_by_user: true,
    })
    .eq("id", day.id)
    .eq("user_id", userId);
  if (error) throw error;
}

// === Lesson CRUD ===

export async function createLessonForDay(
  userId: string,
  week: WeekPlan,
  day: DayPlan,
  profile: ClassProfile,
): Promise<LessonPlan> {
  const topic = day.learningActivity.topic?.trim() || "Hoạt động học mới";
  const { data, error } = await supabase
    .from("lessons")
    .insert({
      user_id: userId,
      day_plan_id: day.id,
      theme_name: week.themeName,
      branch_name: week.branchName,
      topic,
      domain: day.learningActivity.domain || "Phát triển nhận thức",
      lesson_format: day.learningActivity.lessonFormat || "math_4step",
      age_group: week.ageGroup || profile.ageGroup,
      date: day.date || null,
      duration_minutes: 30,
      location: "Trong lớp",
      table_mode: "2col",
      objectives: { knowledge: [], skills: [], attitude: [] },
      preparation: { teacher: [], children: [] },
      steps: [
        {
          id: "step_1",
          stageTitle: "Hoạt động 1: Gây hứng thú",
          duration: "3–5 phút",
          teacherActivity: "",
          childActivity: "",
        },
        {
          id: "step_2",
          stageTitle: "Hoạt động 2: Nội dung chính",
          duration: "15–20 phút",
          teacherActivity: "",
          childActivity: "",
        },
        {
          id: "step_3",
          stageTitle: "Hoạt động 3: Củng cố & Kết thúc",
          duration: "5 phút",
          teacherActivity: "",
          childActivity: "",
        },
      ],
    })
    .select("*")
    .single();
  if (error) throw error;

  const lesson = mapLesson(data as Record<string, unknown>);
  await supabase
    .from("day_plans")
    .update({
      learning_activity: {
        ...day.learningActivity,
        topic,
        lessonId: lesson.id,
      },
    })
    .eq("id", day.id)
    .eq("user_id", userId);

  return lesson;
}

export async function saveLesson(userId: string, lesson: LessonPlan): Promise<LessonPlan> {
  const qaFlags = auditLessonPlan(lesson);
  const { data, error } = await supabase
    .from("lessons")
    .update({
      topic: lesson.topic,
      domain: lesson.domain,
      activity_type: lesson.activityType,
      lesson_format: lesson.lessonFormat,
      age_group: lesson.ageGroup,
      date: lesson.date || null,
      duration_minutes: lesson.durationMinutes,
      location: lesson.location,
      table_mode: lesson.tableMode,
      mt_codes: lesson.mtCodes,
      objectives: lesson.objectives,
      preparation: lesson.preparation,
      steps: lesson.steps,
      extensions: lesson.extensions ?? {},
      qa_flags: qaFlags,
      edited_by_user: true,
    })
    .eq("id", lesson.id)
    .eq("user_id", userId)
    .select("*")
    .single();
  if (error) throw error;

  if (lesson.dayId) {
    const { data: dayRow } = await supabase
      .from("day_plans")
      .select("learning_activity")
      .eq("id", lesson.dayId)
      .eq("user_id", userId)
      .maybeSingle();
    if (dayRow) {
      const currentLa = ((dayRow as Record<string, unknown>).learning_activity as Record<string, unknown>) ?? {};
      await supabase
        .from("day_plans")
        .update({
          learning_activity: {
            ...currentLa,
            lessonId: lesson.id,
            domain: lesson.domain,
            topic: lesson.topic,
            lessonFormat: lesson.lessonFormat,
          },
        })
        .eq("id", lesson.dayId)
        .eq("user_id", userId);
    }
  }

  return mapLesson(data as Record<string, unknown>);
}

// === Enqueue AI Request for Antigravity ===

export async function enqueueAiRequest(params: {
  userId: string;
  mode: AiRequestMode;
  targetThemeId?: string;
  targetWeekId?: string;
  targetDayId?: string;
  targetLessonId?: string;
  payload: Record<string, unknown>;
}): Promise<void> {
  const { error } = await supabase.from("ai_requests").insert({
    user_id: params.userId,
    mode: params.mode,
    status: "pending",
    target_theme_id: params.targetThemeId ?? null,
    target_week_id: params.targetWeekId ?? null,
    target_day_id: params.targetDayId ?? null,
    target_lesson_id: params.targetLessonId ?? null,
    payload: params.payload,
  });
  if (error) throw error;
}
