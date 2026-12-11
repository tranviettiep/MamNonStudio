import {
  summarizeAttendanceForDiary,
  type AssessmentRating,
  type AttendanceRecord,
  type AttendanceStatus,
  type DayPlan,
  type Student,
  type StudentAssessment,
  type StudentGender,
} from "@mamnonstudio/shared";
import { supabase } from "./supabase";

export interface ClassroomData {
  students: Student[];
  attendanceRecords: AttendanceRecord[];
  assessments: StudentAssessment[];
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

export async function loadClassroomData(userId: string): Promise<ClassroomData> {
  const [stRes, attRes, asRes] = await Promise.all([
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
  ]);

  if (stRes.error) throw stRes.error;
  if (attRes.error) throw attRes.error;
  if (asRes.error) throw asRes.error;

  return {
    students: ((stRes.data ?? []) as Record<string, unknown>[]).map(mapStudent),
    attendanceRecords: ((attRes.data ?? []) as Record<string, unknown>[]).map(mapAttendance),
    assessments: ((asRes.data ?? []) as Record<string, unknown>[]).map(mapAssessment),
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

export async function deleteAssessment(userId: string, assessmentId: string): Promise<void> {
  const { error } = await supabase
    .from("student_assessments")
    .delete()
    .eq("id", assessmentId)
    .eq("user_id", userId);
  if (error) throw error;
}
