import {
  summarizeAttendanceForDiary,
  type AssessmentRating,
  type AttendanceRecord,
  type AttendanceStatus,
  type BmiStatus,
  type DayPlan,
  type HealthCheckRound,
  type HealthMeasurement,
  type HeightStatus,
  type MonthlyMealCalendar,
  type ParsedClassroomExcel,
  type Student,
  type StudentAssessment,
  type StudentGender,
  type WeightStatus,
} from "@mamnonstudio/shared";
import { supabase } from "./supabase";

export interface ClassroomData {
  students: Student[];
  attendanceRecords: AttendanceRecord[];
  assessments: StudentAssessment[];
  monthlyMealCalendars: MonthlyMealCalendar[];
  healthRounds: HealthCheckRound[];
  healthMeasurements: HealthMeasurement[];
}

function mapStudent(row: Record<string, unknown>): Student {
  return {
    id: String(row.id),
    schoolYearId: row.school_year_id ? String(row.school_year_id) : null,
    fullName: String(row.full_name ?? ""),
    nickname: String(row.nickname ?? ""),
    birthDate: row.birth_date ? String(row.birth_date) : "",
    gender: (row.gender as StudentGender) || "khac",
    parentName: String(row.parent_name ?? ""),
    parentPhone: String(row.parent_phone ?? ""),
    fatherName: String(row.father_name ?? ""),
    fatherPhone: String(row.father_phone ?? ""),
    motherName: String(row.mother_name ?? ""),
    motherPhone: String(row.mother_phone ?? ""),
    address: String(row.address ?? ""),
    notes: String(row.notes ?? ""),
    isActive: row.is_active !== false,
    sortOrder: Number(row.sort_order ?? 0),
    createdAt: row.created_at ? String(row.created_at) : undefined,
    updatedAt: row.updated_at ? String(row.updated_at) : undefined,
  };
}

function mapAttendance(row: Record<string, unknown>): AttendanceRecord {
  return {
    id: String(row.id),
    studentId: String(row.student_id),
    dayPlanId: row.day_plan_id ? String(row.day_plan_id) : null,
    attendanceDate: String(row.attendance_date),
    status: (row.status as AttendanceStatus) || "present",
    reason: String(row.reason ?? ""),
    healthNote: String(row.health_note ?? ""),
    updatedAt: row.updated_at ? String(row.updated_at) : undefined,
  };
}

function mapAssessment(row: Record<string, unknown>): StudentAssessment {
  return {
    id: String(row.id),
    studentId: String(row.student_id),
    assessmentType: row.assessment_type === "daily" ? "daily" : "theme",
    themeId: row.theme_id ? String(row.theme_id) : null,
    dayPlanId: row.day_plan_id ? String(row.day_plan_id) : null,
    assessmentDate: row.assessment_date ? String(row.assessment_date) : "",
    goalId: String(row.goal_id ?? ""),
    domain: String(row.domain ?? ""),
    mtCode: String(row.mt_code ?? ""),
    rating: (row.rating as AssessmentRating) || "achieved",
    comment: String(row.comment ?? ""),
    updatedAt: row.updated_at ? String(row.updated_at) : undefined,
  };
}

function mapMonthlyMealCalendar(row: Record<string, unknown>): MonthlyMealCalendar {
  return {
    id: String(row.id),
    schoolYearId: row.school_year_id ? String(row.school_year_id) : null,
    yearMonth: String(row.year_month ?? ""),
    excludedDates: Array.isArray(row.excluded_dates)
      ? row.excluded_dates.map((d) => String(d))
      : [],
    note: String(row.note ?? ""),
    updatedAt: row.updated_at ? String(row.updated_at) : undefined,
  };
}

function mapHealthRound(row: Record<string, unknown>): HealthCheckRound {
  return {
    id: String(row.id),
    schoolYearId: row.school_year_id ? String(row.school_year_id) : null,
    roundNumber: Number(row.round_number ?? 1),
    title: String(row.title ?? ""),
    checkDate: String(row.check_date ?? new Date().toISOString().slice(0, 10)),
    authorityName: String(row.authority_name ?? ""),
    campusName: String(row.campus_name ?? ""),
    locationName: String(row.location_name ?? ""),
    principalName: String(row.principal_name ?? ""),
    createdAt: row.created_at ? String(row.created_at) : undefined,
    updatedAt: row.updated_at ? String(row.updated_at) : undefined,
  };
}

function mapHealthMeasurement(row: Record<string, unknown>): HealthMeasurement {
  return {
    id: String(row.id),
    roundId: String(row.round_id),
    studentId: String(row.student_id),
    weightKg:
      row.weight_kg !== null && row.weight_kg !== undefined ? Number(row.weight_kg) : null,
    heightCm:
      row.height_cm !== null && row.height_cm !== undefined ? Number(row.height_cm) : null,
    weightStatus: (row.weight_status as WeightStatus) || "normal",
    heightStatus: (row.height_status as HeightStatus) || "normal",
    bmiStatus: (row.bmi_status as BmiStatus) || "normal",
    manualOverride: Boolean(row.manual_override),
    note: String(row.note ?? ""),
    updatedAt: row.updated_at ? String(row.updated_at) : undefined,
  };
}

export async function loadClassroomData(userId: string): Promise<ClassroomData> {
  const [stRes, attRes, asRes, calRes, roundRes, measRes] = await Promise.all([
    supabase
      .from("students")
      .select("*")
      .eq("user_id", userId)
      .order("sort_order", { ascending: true })
      .order("full_name", { ascending: true }),
    supabase
      .from("attendance_records")
      .select("*")
      .eq("user_id", userId)
      .order("attendance_date", { ascending: false }),
    supabase
      .from("student_assessments")
      .select("*")
      .eq("user_id", userId)
      .order("updated_at", { ascending: false }),
    supabase
      .from("monthly_meal_calendars")
      .select("*")
      .eq("user_id", userId)
      .order("year_month", { ascending: false }),
    supabase
      .from("health_check_rounds")
      .select("*")
      .eq("user_id", userId)
      .order("round_number", { ascending: true })
      .order("check_date", { ascending: true }),
    supabase
      .from("health_measurements")
      .select("*")
      .eq("user_id", userId),
  ]);

  if (stRes.error) throw stRes.error;
  if (attRes.error) throw attRes.error;
  if (asRes.error) throw asRes.error;
  if (calRes.error) throw calRes.error;
  if (roundRes.error) throw roundRes.error;
  if (measRes.error) throw measRes.error;

  return {
    students: ((stRes.data ?? []) as Record<string, unknown>[]).map(mapStudent),
    attendanceRecords: ((attRes.data ?? []) as Record<string, unknown>[]).map(mapAttendance),
    assessments: ((asRes.data ?? []) as Record<string, unknown>[]).map(mapAssessment),
    monthlyMealCalendars: ((calRes.data ?? []) as Record<string, unknown>[]).map(
      mapMonthlyMealCalendar,
    ),
    healthRounds: ((roundRes.data ?? []) as Record<string, unknown>[]).map(mapHealthRound),
    healthMeasurements: ((measRes.data ?? []) as Record<string, unknown>[]).map(
      mapHealthMeasurement,
    ),
  };
}

export async function addStudentsBulk(
  userId: string,
  schoolYearId: string | null,
  rawLines: string,
  startOrder = 1,
): Promise<number> {
  const names = rawLines
    .split(/\r?\n/)
    .map((line) => line.replace(/^\s*\d+[\.\)\-\s]+/, "").trim())
    .filter(Boolean);

  if (names.length === 0) return 0;

  const payload = names.map((fullName, idx) => ({
    user_id: userId,
    school_year_id: schoolYearId,
    full_name: fullName,
    sort_order: startOrder + idx,
    is_active: true,
  }));

  const { error } = await supabase.from("students").insert(payload);
  if (error) throw error;
  return names.length;
}

export async function saveStudent(
  userId: string,
  student: Partial<Student> & { fullName: string },
  schoolYearId: string | null,
): Promise<void> {
  if (student.id) {
    const { error } = await supabase
      .from("students")
      .update({
        full_name: student.fullName.trim(),
        nickname: student.nickname?.trim() ?? "",
        birth_date: student.birthDate || null,
        gender: student.gender || "khac",
        parent_name: student.parentName?.trim() ?? "",
        parent_phone: student.parentPhone?.trim() ?? "",
        father_name: student.fatherName?.trim() ?? "",
        father_phone: student.fatherPhone?.trim() ?? "",
        mother_name: student.motherName?.trim() ?? "",
        mother_phone: student.motherPhone?.trim() ?? "",
        address: student.address?.trim() ?? "",
        notes: student.notes?.trim() ?? "",
        is_active: student.isActive !== false,
      })
      .eq("id", student.id)
      .eq("user_id", userId);
    if (error) throw error;
    return;
  }

  const { error } = await supabase.from("students").insert({
    user_id: userId,
    school_year_id: schoolYearId,
    full_name: student.fullName.trim(),
    nickname: student.nickname?.trim() ?? "",
    birth_date: student.birthDate || null,
    gender: student.gender || "khac",
    parent_name: student.parentName?.trim() ?? "",
    parent_phone: student.parentPhone?.trim() ?? "",
    father_name: student.fatherName?.trim() ?? "",
    father_phone: student.fatherPhone?.trim() ?? "",
    mother_name: student.motherName?.trim() ?? "",
    mother_phone: student.motherPhone?.trim() ?? "",
    address: student.address?.trim() ?? "",
    notes: student.notes?.trim() ?? "",
    sort_order: student.sortOrder ?? 0,
    is_active: true,
  });
  if (error) throw error;
}

export async function deleteStudent(userId: string, studentId: string): Promise<void> {
  const { error } = await supabase
    .from("students")
    .delete()
    .eq("id", studentId)
    .eq("user_id", userId);
  if (error) throw error;
}

/**
 * Lưu điểm danh cả lớp cho 1 ngày VÀ tự động đổ Sĩ số / Vắng / Lý do / Sức khỏe
 * sang mục VI. Nhật ký ngày của Kế hoạch ngày tương ứng trên Supabase.
 */
export async function saveDailyAttendanceAndSyncDiary(params: {
  userId: string;
  attendanceDate: string;
  students: Student[];
  records: Array<{
    studentId: string;
    status: AttendanceStatus;
    reason: string;
    healthNote: string;
  }>;
  matchingDayPlan: DayPlan | null;
}): Promise<{ syncedDayPlan: boolean }> {
  const upsertRows = params.records.map((r) => ({
    user_id: params.userId,
    student_id: r.studentId,
    day_plan_id: params.matchingDayPlan?.id ?? null,
    attendance_date: params.attendanceDate,
    status: r.status,
    reason: r.reason.trim(),
    health_note: r.healthNote.trim(),
  }));

  if (upsertRows.length > 0) {
    const { error } = await supabase
      .from("attendance_records")
      .upsert(upsertRows, { onConflict: "student_id,attendance_date" });
    if (error) throw error;
  }

  if (!params.matchingDayPlan) {
    return { syncedDayPlan: false };
  }

  const normalizedRecords: AttendanceRecord[] = params.records.map((r, idx) => ({
    id: `tmp_${idx}`,
    studentId: r.studentId,
    dayPlanId: params.matchingDayPlan?.id ?? null,
    attendanceDate: params.attendanceDate,
    status: r.status,
    reason: r.reason,
    healthNote: r.healthNote,
  }));

  const summary = summarizeAttendanceForDiary(params.students, normalizedRecords);
  const nextDiary = {
    ...params.matchingDayPlan.diary,
    attendance: summary.diaryPatch.attendance,
    absentCount: summary.diaryPatch.absentCount,
    absentReason: summary.diaryPatch.absentReason,
    ...(summary.diaryPatch.healthStatus
      ? { healthStatus: summary.diaryPatch.healthStatus }
      : {}),
  };

  const { error: dayErr } = await supabase
    .from("day_plans")
    .update({ diary: nextDiary })
    .eq("id", params.matchingDayPlan.id)
    .eq("user_id", params.userId);
  if (dayErr) throw dayErr;

  return { syncedDayPlan: true };
}

export async function saveAssessment(params: {
  userId: string;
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
}): Promise<void> {
  if (params.existingId) {
    const { error } = await supabase
      .from("student_assessments")
      .update({
        rating: params.rating,
        comment: params.comment ?? "",
      })
      .eq("id", params.existingId)
      .eq("user_id", params.userId);
    if (error) throw error;
    return;
  }

  const { error } = await supabase.from("student_assessments").insert({
    user_id: params.userId,
    student_id: params.studentId,
    assessment_type: params.assessmentType,
    theme_id: params.themeId ?? null,
    day_plan_id: params.dayPlanId ?? null,
    assessment_date: params.assessmentDate || null,
    goal_id: params.goalId ?? "",
    domain: params.domain ?? "",
    mt_code: params.mtCode ?? "",
    rating: params.rating,
    comment: params.comment ?? "",
  });
  if (error) throw error;
}

export async function saveThemeGoalBulkRating(params: {
  userId: string;
  themeId: string;
  goalId: string;
  domain: string;
  mtCode: string;
  rating: AssessmentRating;
  existingIds: string[];
  newStudentIds: string[];
}): Promise<void> {
  if (params.existingIds.length > 0) {
    const { error } = await supabase
      .from("student_assessments")
      .update({ rating: params.rating })
      .in("id", params.existingIds)
      .eq("user_id", params.userId);
    if (error) throw error;
  }

  if (params.newStudentIds.length > 0) {
    const rows = params.newStudentIds.map((studentId) => ({
      user_id: params.userId,
      student_id: studentId,
      assessment_type: "theme" as const,
      theme_id: params.themeId,
      day_plan_id: null,
      assessment_date: null,
      goal_id: params.goalId,
      domain: params.domain,
      mt_code: params.mtCode,
      rating: params.rating,
      comment: "",
    }));
    const { error } = await supabase.from("student_assessments").insert(rows);
    if (error) throw error;
  }
}

export async function deleteAssessment(userId: string, assessmentId: string): Promise<void> {
  const { error } = await supabase
    .from("student_assessments")
    .delete()
    .eq("id", assessmentId)
    .eq("user_id", userId);
  if (error) throw error;
}

// === Phase 4: Monthly Meal Calendar, Single-cell Attendance & Periodic Health Checks ===

export async function saveMonthlyMealCalendar(params: {
  userId: string;
  schoolYearId: string | null;
  yearMonth: string;
  excludedDates: string[];
  note?: string;
}): Promise<void> {
  const uniqueExcluded = Array.from(new Set(params.excludedDates)).sort();
  const { error } = await supabase.from("monthly_meal_calendars").upsert(
    {
      user_id: params.userId,
      school_year_id: params.schoolYearId,
      year_month: params.yearMonth,
      excluded_dates: uniqueExcluded,
      note: params.note ?? "",
    },
    { onConflict: "user_id,year_month" },
  );
  if (error) throw error;
}

export async function upsertAttendanceBulk(params: {
  userId: string;
  entries: Array<{
    studentId: string;
    attendanceDate: string;
    status: AttendanceStatus;
    dayPlanId?: string | null;
  }>;
}): Promise<void> {
  if (params.entries.length === 0) return;
  const rows = params.entries.map((e) => ({
    user_id: params.userId,
    student_id: e.studentId,
    day_plan_id: e.dayPlanId ?? null,
    attendance_date: e.attendanceDate,
    status: e.status,
  }));
  const { error } = await supabase
    .from("attendance_records")
    .upsert(rows, { onConflict: "student_id,attendance_date" });
  if (error) throw error;
}

export async function saveHealthCheckRound(params: {
  userId: string;
  schoolYearId: string | null;
  round: Partial<HealthCheckRound> & { checkDate: string; roundNumber: number };
}): Promise<string> {
  const payload = {
    user_id: params.userId,
    school_year_id: params.schoolYearId,
    round_number: params.round.roundNumber,
    title: params.round.title?.trim() ?? "",
    check_date: params.round.checkDate,
    authority_name: params.round.authorityName?.trim() ?? "",
    campus_name: params.round.campusName?.trim() ?? "",
    location_name: params.round.locationName?.trim() ?? "",
    principal_name: params.round.principalName?.trim() ?? "",
  };

  if (params.round.id) {
    const { error } = await supabase
      .from("health_check_rounds")
      .update(payload)
      .eq("id", params.round.id)
      .eq("user_id", params.userId);
    if (error) throw error;
    return params.round.id;
  }

  const { data, error } = await supabase
    .from("health_check_rounds")
    .insert(payload)
    .select("id")
    .single();
  if (error) throw error;
  return String((data as Record<string, unknown>).id);
}

export async function deleteHealthCheckRound(userId: string, roundId: string): Promise<void> {
  const { error } = await supabase
    .from("health_check_rounds")
    .delete()
    .eq("id", roundId)
    .eq("user_id", userId);
  if (error) throw error;
}

export async function saveHealthMeasurementsBulk(params: {
  userId: string;
  roundId: string;
  measurements: Array<{
    studentId: string;
    weightKg: number | null;
    heightCm: number | null;
    weightStatus: WeightStatus;
    heightStatus: HeightStatus;
    bmiStatus: BmiStatus;
    manualOverride: boolean;
    note?: string;
  }>;
}): Promise<void> {
  if (params.measurements.length === 0) return;
  const rows = params.measurements.map((m) => ({
    user_id: params.userId,
    round_id: params.roundId,
    student_id: m.studentId,
    weight_kg: m.weightKg,
    height_cm: m.heightCm,
    weight_status: m.weightStatus,
    height_status: m.heightStatus,
    bmi_status: m.bmiStatus,
    manual_override: m.manualOverride,
    note: m.note ?? "",
  }));

  const { error } = await supabase
    .from("health_measurements")
    .upsert(rows, { onConflict: "round_id,student_id" });
  if (error) throw error;
}

function normalizeStudentNameKey(name: string): string {
  return name.trim().replace(/\s+/g, " ").toLowerCase();
}

/**
 * Nhập trực tiếp từ file Excel (.xlsx) mẫu Công ăn tháng hoặc Cân đo sức khỏe:
 * - Tự khớp trẻ theo Họ tên (không phân biệt hoa/thường), tự thêm trẻ còn thiếu,
 *   và bổ sung ngày sinh / giới tính cho trẻ hiện có nếu file Cân đo có thông tin.
 * - Lưu tiếp dữ liệu công ăn tháng hoặc đợt cân đo lên Supabase.
 */
export async function importClassroomExcelData(params: {
  userId: string;
  schoolYearId: string | null;
  existingStudents: Student[];
  parsed: ParsedClassroomExcel;
}): Promise<{
  kind: ParsedClassroomExcel["kind"];
  addedStudents: number;
  updatedStudents: number;
  importedRecords: number;
  createdRoundId?: string;
  yearMonth?: string;
}> {
  const { userId, schoolYearId, existingStudents, parsed } = params;
  const studentByKey = new Map<string, Student>();
  for (const st of existingStudents) {
    studentByKey.set(normalizeStudentNameKey(st.fullName), st);
  }

  let nextSortOrder =
    existingStudents.reduce((max, s) => Math.max(max, s.sortOrder), 0) + 1;

  const toInsert: Array<{
    user_id: string;
    school_year_id: string | null;
    full_name: string;
    birth_date: string | null;
    gender: StudentGender;
    sort_order: number;
    is_active: boolean;
  }> = [];

  let updatedStudents = 0;
  for (const seed of parsed.students) {
    const key = normalizeStudentNameKey(seed.fullName);
    const existing = studentByKey.get(key);
    if (!existing) {
      toInsert.push({
        user_id: userId,
        school_year_id: schoolYearId,
        full_name: seed.fullName.trim(),
        birth_date: seed.birthDate || null,
        gender: seed.gender || "khac",
        sort_order: nextSortOrder++,
        is_active: true,
      });
    } else if (
      (seed.birthDate && !existing.birthDate) ||
      (seed.gender && seed.gender !== "khac" && existing.gender === "khac")
    ) {
      const { error } = await supabase
        .from("students")
        .update({
          birth_date: existing.birthDate || seed.birthDate || null,
          gender: existing.gender !== "khac" ? existing.gender : (seed.gender || "khac"),
        })
        .eq("id", existing.id)
        .eq("user_id", userId);
      if (error) throw error;
      updatedStudents += 1;
    }
  }

  if (toInsert.length > 0) {
    const { data: insertedRows, error } = await supabase
      .from("students")
      .insert(toInsert)
      .select("*");
    if (error) throw error;
    for (const row of (insertedRows ?? []) as Record<string, unknown>[]) {
      const mapped = mapStudent(row);
      studentByKey.set(normalizeStudentNameKey(mapped.fullName), mapped);
    }
  }

  if (parsed.kind === "monthly_attendance") {
    await saveMonthlyMealCalendar({
      userId,
      schoolYearId,
      yearMonth: parsed.yearMonth,
      excludedDates: parsed.excludedDates,
    });

    const attEntries = parsed.entries
      .map((e) => {
        const st = studentByKey.get(normalizeStudentNameKey(e.fullName));
        if (!st) return null;
        return {
          studentId: st.id,
          attendanceDate: e.dateIso,
          status: e.status,
        };
      })
      .filter((x): x is { studentId: string; attendanceDate: string; status: AttendanceStatus } =>
        Boolean(x),
      );

    // Upsert in chunks of 300 to stay well within payload limits
    for (let i = 0; i < attEntries.length; i += 300) {
      await upsertAttendanceBulk({
        userId,
        entries: attEntries.slice(i, i + 300),
      });
    }

    return {
      kind: "monthly_attendance",
      addedStudents: toInsert.length,
      updatedStudents,
      importedRecords: attEntries.length,
      yearMonth: parsed.yearMonth,
    };
  }

  // Health check import
  const roundId = await saveHealthCheckRound({
    userId,
    schoolYearId,
    round: {
      roundNumber: parsed.roundMeta.roundNumber,
      title: parsed.roundMeta.title,
      checkDate: parsed.roundMeta.checkDate,
      authorityName: parsed.roundMeta.authorityName,
      campusName: parsed.roundMeta.campusName,
      locationName: parsed.roundMeta.locationName,
      principalName: parsed.roundMeta.principalName,
    },
  });

  const measEntries = parsed.measurements
    .map((m) => {
      const st = studentByKey.get(normalizeStudentNameKey(m.fullName));
      if (!st) return null;
      return {
        studentId: st.id,
        weightKg: m.weightKg,
        heightCm: m.heightCm,
        weightStatus: m.weightStatus,
        heightStatus: m.heightStatus,
        bmiStatus: m.bmiStatus,
        manualOverride: false,
      };
    })
    .filter((x): x is NonNullable<typeof x> => Boolean(x));

  await saveHealthMeasurementsBulk({
    userId,
    roundId,
    measurements: measEntries,
  });

  return {
    kind: "health_check",
    addedStudents: toInsert.length,
    updatedStudents,
    importedRecords: measEntries.length,
    createdRoundId: roundId,
  };
}
