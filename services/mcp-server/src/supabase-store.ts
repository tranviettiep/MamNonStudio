import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import fs from "node:fs/promises";
import path from "node:path";
import {
  auditLessonPlan,
  auditThemePlan,
  auditWeekPlan,
  DEFAULT_CLASS_PROFILE,
  type AiRequest,
  type AiRequestMode,
  type ClassProfile,
  type LessonPlan,
  type ThemePlan,
  type WeekPlan,
} from "@mamnonstudio/shared";
import { exportLessonToDocxFile, readReferenceFile } from "@mamnonstudio/shared/node";

export interface SupabaseStoreConfig {
  supabaseUrl: string;
  supabaseKey: string;
  teacherUserId: string;
  teacherEmail?: string;
  teacherPassword?: string;
  webAppUrl?: string;
  dataDir: string;
}

export class SupabaseNotebookStore {
  readonly client: SupabaseClient | null;
  teacherUserId: string;
  readonly teacherEmail: string;
  readonly teacherPassword: string;
  readonly webAppUrl: string;
  readonly dataDir: string;
  readonly referenceDir: string;
  readonly exportDir: string;
  configError?: string;
  private signedIn = false;

  constructor(config: SupabaseStoreConfig) {
    this.teacherUserId = config.teacherUserId.trim();
    this.teacherEmail = (config.teacherEmail || "").trim();
    this.teacherPassword = (config.teacherPassword || "").trim();
    this.webAppUrl = (config.webAppUrl || "https://tranviettiep.github.io/MamNonStudio/").trim();
    this.dataDir = path.resolve(config.dataDir);
    this.referenceDir = path.join(this.dataDir, "MauCuaTruong");
    this.exportDir = path.join(this.dataDir, "GiaoAn_XuatRa");

    const hasServiceMode = Boolean(config.supabaseUrl && config.supabaseKey && this.teacherUserId);
    const hasPasswordMode = Boolean(
      config.supabaseUrl && config.supabaseKey && this.teacherEmail && this.teacherPassword,
    );

    if (!hasServiceMode && !hasPasswordMode) {
      this.client = null;
      this.configError =
        "Chưa nhập mật khẩu tài khoản cô giáo (MAMNON_TEACHER_PASSWORD) hoặc SUPABASE_SERVICE_ROLE_KEY trong tệp .env cấu hình Plugin.";
    } else {
      this.client = createClient(config.supabaseUrl, config.supabaseKey, {
        auth: {
          persistSession: false,
          autoRefreshToken: hasPasswordMode,
        },
      });
    }
  }

  private async ensureAuth(): Promise<SupabaseClient> {
    if (!this.client) {
      throw new Error(this.configError || "Chưa cấu hình kết nối Supabase.");
    }
    if (this.teacherEmail && this.teacherPassword && !this.signedIn) {
      const { data, error } = await this.client.auth.signInWithPassword({
        email: this.teacherEmail,
        password: this.teacherPassword,
      });
      if (error || !data.user) {
        this.configError = `Đăng nhập tài khoản ${this.teacherEmail} thất bại: ${error?.message || "Sai mật khẩu"}`;
        throw new Error(this.configError);
      }
      this.teacherUserId = data.user.id;
      this.signedIn = true;
    }
    return this.client;
  }

  private requireClient(): SupabaseClient {
    if (!this.client) {
      throw new Error(this.configError || "Chưa cấu hình kết nối Supabase.");
    }
    return this.client;
  }

  async getCompactTree(): Promise<{
    configured: boolean;
    configError?: string;
    classLabel?: string;
    schoolYearName?: string;
    webAppUrl?: string;
    themes: Array<{
      id: string;
      themeName: string;
      weekCount: number;
      orderIndex: number | null;
      colorToken: string;
      startDate: string;
      endDate: string;
      weeks: Array<{
        id: string;
        themeId: string;
        branchName: string;
        weekNumber: number;
        weekInTheme: number;
        startDate: string;
        endDate: string;
        days: Array<{
          id: string;
          dayOfWeek: number;
          date: string;
          isHoliday: boolean;
          eventLabel: string;
          domain: string;
          topic: string;
          lessonId?: string;
        }>;
      }>;
    }>;
    pendingRequests: AiRequest[];
  }> {
    if (!this.client) {
      return {
        configured: false,
        configError: this.configError,
        webAppUrl: this.webAppUrl,
        themes: [],
        pendingRequests: [],
      };
    }

    try {
      await this.ensureAuth();
    } catch (err) {
      return {
        configured: false,
        configError: err instanceof Error ? err.message : "Đăng nhập Supabase thất bại.",
        webAppUrl: this.webAppUrl,
        themes: [],
        pendingRequests: [],
      };
    }

    const uid = this.teacherUserId;
    const [profileRes, yearRes, themesRes, weeksRes, daysRes, reqRes] = await Promise.all([
      this.client.from("class_profiles").select("*").eq("user_id", uid).maybeSingle(),
      this.client
        .from("school_years")
        .select("*")
        .eq("user_id", uid)
        .order("is_active", { ascending: false })
        .limit(1)
        .maybeSingle(),
      this.client
        .from("themes")
        .select("id, theme_name, week_count, order_index, color_token, start_date, end_date")
        .eq("user_id", uid)
        .order("order_index", { ascending: true, nullsFirst: false }),
      this.client
        .from("weeks")
        .select("id, theme_id, branch_name, week_number, week_in_theme, start_date, end_date")
        .eq("user_id", uid)
        .order("week_in_theme", { ascending: true }),
      this.client
        .from("day_plans")
        .select("id, week_id, day_of_week, date, is_holiday, event_label, learning_activity")
        .eq("user_id", uid)
        .order("day_of_week", { ascending: true }),
      this.client
        .from("ai_requests")
        .select("*")
        .eq("user_id", uid)
        .eq("status", "pending")
        .order("created_at", { ascending: false })
        .limit(10),
    ]);

    const daysByWeek = new Map<string, Array<Record<string, unknown>>>();
    for (const d of (daysRes.data ?? []) as Array<Record<string, unknown>>) {
      const wid = String(d.week_id);
      const list = daysByWeek.get(wid) ?? [];
      list.push(d);
      daysByWeek.set(wid, list);
    }

    const weeksByTheme = new Map<string, Array<Record<string, unknown>>>();
    for (const w of (weeksRes.data ?? []) as Array<Record<string, unknown>>) {
      const tid = String(w.theme_id ?? "");
      const list = weeksByTheme.get(tid) ?? [];
      list.push(w);
      weeksByTheme.set(tid, list);
    }

    const themes = ((themesRes.data ?? []) as Array<Record<string, unknown>>).map((t) => {
      const tid = String(t.id);
      const tWeeks = (weeksByTheme.get(tid) ?? []).map((w) => {
        const wid = String(w.id);
        const wDays = (daysByWeek.get(wid) ?? []).map((d) => {
          const la = (d.learning_activity as Record<string, unknown>) ?? {};
          return {
            id: String(d.id),
            dayOfWeek: Number(d.day_of_week ?? 2),
            date: d.date ? String(d.date) : "",
            isHoliday: Boolean(d.is_holiday),
            eventLabel: String(d.event_label ?? ""),
            domain: String(la.domain ?? ""),
            topic: String(la.topic ?? ""),
            lessonId: la.lessonId ? String(la.lessonId) : undefined,
          };
        });
        return {
          id: wid,
          themeId: tid,
          branchName: String(w.branch_name ?? ""),
          weekNumber: Number(w.week_number ?? 1),
          weekInTheme: Number(w.week_in_theme ?? 1),
          startDate: w.start_date ? String(w.start_date) : "",
          endDate: w.end_date ? String(w.end_date) : "",
          days: wDays,
        };
      });

      return {
        id: tid,
        themeName: String(t.theme_name ?? ""),
        weekCount: Number(t.week_count ?? 1),
        orderIndex: t.order_index === null || t.order_index === undefined ? null : Number(t.order_index),
        colorToken: String(t.color_token ?? "amber"),
        startDate: t.start_date ? String(t.start_date) : "",
        endDate: t.end_date ? String(t.end_date) : "",
        weeks: tWeeks,
      };
    });

    const pendingRequests: AiRequest[] = ((reqRes.data ?? []) as Array<Record<string, unknown>>).map(
      (r) => ({
        id: String(r.id),
        mode: String(r.mode) as AiRequestMode,
        status: String(r.status) as AiRequest["status"],
        targetLessonId: r.target_lesson_id ? String(r.target_lesson_id) : null,
        targetWeekId: r.target_week_id ? String(r.target_week_id) : null,
        targetThemeId: r.target_theme_id ? String(r.target_theme_id) : null,
        targetDayId: r.target_day_id ? String(r.target_day_id) : null,
        payload: (r.payload as Record<string, unknown>) ?? {},
        resultSummary: r.result_summary ? String(r.result_summary) : null,
        createdAt: String(r.created_at),
      }),
    );

    const pRow = profileRes.data as Record<string, unknown> | null;
    const yRow = yearRes.data as Record<string, unknown> | null;

    return {
      configured: true,
      classLabel: pRow ? `${pRow.class_name} • ${pRow.school_name}` : undefined,
      schoolYearName: yRow ? String(yRow.name) : undefined,
      webAppUrl: this.webAppUrl,
      themes,
      pendingRequests,
    };
  }

  async getProfile(): Promise<ClassProfile> {
    const client = await this.ensureAuth();
    const { data } = await client
      .from("class_profiles")
      .select("*")
      .eq("user_id", this.teacherUserId)
      .maybeSingle();
    if (!data) return { ...DEFAULT_CLASS_PROFILE };
    const r = data as Record<string, unknown>;
    return {
      id: String(r.id),
      schemaVersion: "2.0",
      schoolName: String(r.school_name ?? DEFAULT_CLASS_PROFILE.schoolName),
      className: String(r.class_name ?? DEFAULT_CLASS_PROFILE.className),
      teacherName: String(r.teacher_name ?? ""),
      ageGroup: String(r.age_group ?? "5-6 tuổi"),
      studentCount: Number(r.student_count ?? 28),
      schoolYear: String(r.school_year ?? "2026 - 2027"),
      templateStyle: r.template_style === "mau_2" ? "mau_2" : "mau_1",
      principalSignatureTitle: String(r.principal_signature_title ?? "TM. BAN GIÁM HIỆU"),
    };
  }

  async enqueueRequest(params: {
    mode: AiRequestMode;
    themeId?: string;
    weekId?: string;
    dayId?: string;
    lessonId?: string;
    payload: Record<string, unknown>;
  }): Promise<string> {
    const client = await this.ensureAuth();
    const { data, error } = await client
      .from("ai_requests")
      .insert({
        user_id: this.teacherUserId,
        mode: params.mode,
        status: "pending",
        target_theme_id: params.themeId ?? null,
        target_week_id: params.weekId ?? null,
        target_day_id: params.dayId ?? null,
        target_lesson_id: params.lessonId ?? null,
        payload: params.payload,
      })
      .select("id")
      .single();
    if (error) throw error;
    return String((data as Record<string, unknown>).id);
  }

  async getLatestRequest(requestId?: string): Promise<{
    profile: ClassProfile;
    request: AiRequest | null;
  }> {
    const client = await this.ensureAuth();
    const profile = await this.getProfile();

    let data: Record<string, unknown> | null = null;
    if (requestId) {
      const res = await client
        .from("ai_requests")
        .select("*")
        .eq("id", requestId)
        .eq("user_id", this.teacherUserId)
        .maybeSingle();
      data = (res.data as Record<string, unknown> | null) ?? null;
    } else {
      const pendingRes = await client
        .from("ai_requests")
        .select("*")
        .eq("user_id", this.teacherUserId)
        .eq("status", "pending")
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      data = (pendingRes.data as Record<string, unknown> | null) ?? null;

      if (!data) {
        const latestRes = await client
          .from("ai_requests")
          .select("*")
          .eq("user_id", this.teacherUserId)
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle();
        data = (latestRes.data as Record<string, unknown> | null) ?? null;
      }
    }

    if (!data) return { profile, request: null };
    const r = data;
    return {
      profile,
      request: {
        id: String(r.id),
        mode: String(r.mode) as AiRequestMode,
        status: String(r.status) as AiRequest["status"],
        targetLessonId: r.target_lesson_id ? String(r.target_lesson_id) : null,
        targetWeekId: r.target_week_id ? String(r.target_week_id) : null,
        targetThemeId: r.target_theme_id ? String(r.target_theme_id) : null,
        targetDayId: r.target_day_id ? String(r.target_day_id) : null,
        payload: (r.payload as Record<string, unknown>) ?? {},
        resultSummary: r.result_summary ? String(r.result_summary) : null,
        createdAt: String(r.created_at),
      },
    };
  }

  async deletePendingRequest(params: {
    requestId?: string;
    clearAll?: boolean;
  }): Promise<number> {
    const client = await this.ensureAuth();
    let query = client
      .from("ai_requests")
      .delete()
      .eq("user_id", this.teacherUserId)
      .eq("status", "pending");

    if (!params.clearAll) {
      if (!params.requestId) return 0;
      query = query.eq("id", params.requestId);
    }

    const { data, error } = await query.select("id");
    if (error) throw error;
    return Array.isArray(data) ? data.length : 0;
  }

  async markRequestDone(requestId: string, summary: string): Promise<void> {
    const client = await this.ensureAuth();
    await client
      .from("ai_requests")
      .update({ status: "done", result_summary: summary })
      .eq("id", requestId)
      .eq("user_id", this.teacherUserId);
  }

  async saveLesson(lesson: LessonPlan, requestId?: string): Promise<{
    id: string;
    qaFlags: LessonPlan["qaFlags"];
  }> {
    const client = await this.ensureAuth();
    const qaFlags = auditLessonPlan(lesson);

    const record = {
      user_id: this.teacherUserId,
      day_plan_id: lesson.dayId || null,
      theme_name: lesson.themeName,
      branch_name: lesson.branchName,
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
      pedagogy: lesson.pedagogy ?? {},
      objectives: lesson.objectives,
      preparation: lesson.preparation,
      steps: lesson.steps,
      extensions: lesson.extensions ?? {},
      qa_flags: qaFlags,
      edited_by_user: false,
    };

    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(lesson.id);
    const { data, error } = isUuid
      ? await client
          .from("lessons")
          .upsert({ id: lesson.id, ...record }, { onConflict: "id" })
          .select("id")
          .single()
      : await client.from("lessons").insert(record).select("id").single();

    if (error) throw error;
    const savedId = String((data as Record<string, unknown>).id);

    if (lesson.dayId) {
      const { data: dayRow } = await client
        .from("day_plans")
        .select("learning_activity")
        .eq("id", lesson.dayId)
        .eq("user_id", this.teacherUserId)
        .maybeSingle();
      if (dayRow) {
        const cur = ((dayRow as Record<string, unknown>).learning_activity as Record<string, unknown>) ?? {};
        await client
          .from("day_plans")
          .update({
            learning_activity: {
              ...cur,
              lessonId: savedId,
              domain: lesson.domain,
              topic: lesson.topic,
              lessonFormat: lesson.lessonFormat,
            },
          })
          .eq("id", lesson.dayId)
          .eq("user_id", this.teacherUserId);
      }
    }

    if (requestId) {
      await this.markRequestDone(requestId, `Đã lưu giáo án "${lesson.topic}"`);
    }

    return { id: savedId, qaFlags };
  }

  async saveWeek(week: WeekPlan, requestId?: string): Promise<{ id: string; qaFlags: WeekPlan["qaFlags"] }> {
    const client = await this.ensureAuth();
    const qaFlags = auditWeekPlan(week);

    const { error } = await client
      .from("weeks")
      .update({
        branch_name: week.branchName,
        greeting_and_chat: week.greetingAndChat,
        morning_exercise: week.morningExercise,
        meal_sleep_hygiene: week.mealSleepHygiene,
        dismissal_note: week.dismissalNote,
        weekend_review_template: week.weekendReviewTemplate,
        outdoor_contents: week.outdoorContents,
        corner_activities: week.cornerActivities,
        qa_flags: qaFlags,
      })
      .eq("id", week.id)
      .eq("user_id", this.teacherUserId);
    if (error) throw error;

    for (const day of week.days) {
      await client
        .from("day_plans")
        .update({
          learning_activity: day.learningActivity,
          outdoor_ref_code: day.outdoorRefCode,
          outdoor_summary: day.outdoorSummary,
          afternoon_activity: day.afternoonActivity,
        })
        .eq("id", day.id)
        .eq("user_id", this.teacherUserId)
        .eq("edited_by_user", false);
    }

    if (requestId) {
      await this.markRequestDone(requestId, `Đã lưu kế hoạch tuần "${week.branchName}"`);
    }

    return { id: week.id, qaFlags };
  }

  async saveTheme(theme: ThemePlan, requestId?: string): Promise<{ id: string; qaFlags: ThemePlan["qaFlags"] }> {
    const client = await this.ensureAuth();
    const qaFlags = auditThemePlan(theme);

    const { error } = await client
      .from("themes")
      .update({
        theme_name: theme.themeName,
        goals: theme.goals,
        preparation: theme.preparation,
        qa_flags: qaFlags,
      })
      .eq("id", theme.id)
      .eq("user_id", this.teacherUserId);
    if (error) throw error;

    if (requestId) {
      await this.markRequestDone(requestId, `Đã lưu kế hoạch chủ đề "${theme.themeName}"`);
    }

    return { id: theme.id, qaFlags };
  }

  async exportLessonDocx(lessonId: string): Promise<{ filePath: string; fileName: string }> {
    const client = await this.ensureAuth();
    const profile = await this.getProfile();
    const { data, error } = await client
      .from("lessons")
      .select("*")
      .eq("id", lessonId)
      .eq("user_id", this.teacherUserId)
      .single();
    if (error || !data) throw new Error("Không tìm thấy giáo án trên Supabase.");
    const r = data as Record<string, unknown>;
    const lesson: LessonPlan = {
      schemaVersion: "2.0",
      id: String(r.id),
      dayId: r.day_plan_id ? String(r.day_plan_id) : undefined,
      themeName: String(r.theme_name ?? ""),
      branchName: String(r.branch_name ?? ""),
      topic: String(r.topic ?? ""),
      domain: String(r.domain ?? ""),
      activityType: String(r.activity_type ?? "Hoạt động học"),
      lessonFormat: (r.lesson_format as LessonPlan["lessonFormat"]) || "math_4step",
      ageGroup: String(r.age_group ?? "5-6 tuổi"),
      date: r.date ? String(r.date) : "",
      durationMinutes: Number(r.duration_minutes ?? 30),
      location: String(r.location ?? "Trong lớp"),
      tableMode: r.table_mode === "4col" ? "4col" : "2col",
      mtCodes: Array.isArray(r.mt_codes) ? (r.mt_codes as string[]) : [],
      objectives: (r.objectives as LessonPlan["objectives"]) ?? { knowledge: [], skills: [], attitude: [] },
      preparation: (r.preparation as LessonPlan["preparation"]) ?? { teacher: [], children: [] },
      steps: Array.isArray(r.steps) ? (r.steps as LessonPlan["steps"]) : [],
      qaFlags: Array.isArray(r.qa_flags) ? (r.qa_flags as LessonPlan["qaFlags"]) : [],
      updatedAt: String(r.updated_at ?? new Date().toISOString()),
    };
    return exportLessonToDocxFile(lesson, profile, this.exportDir);
  }

  async saveTeachingAsset(params: {
    assetType: "game" | "slide_html" | "worksheet";
    title: string;
    lessonId?: string;
    dayPlanId?: string;
    payload: Record<string, unknown>;
    requestId?: string;
  }): Promise<{ id: string }> {
    const client = await this.ensureAuth();
    const { data, error } = await client
      .from("teaching_assets")
      .insert({
        user_id: this.teacherUserId,
        asset_type: params.assetType,
        title: params.title,
        lesson_id: params.lessonId || null,
        day_plan_id: params.dayPlanId || null,
        payload: params.payload,
      })
      .select("id")
      .single();
    if (error) throw error;

    if (params.requestId) {
      await this.markRequestDone(params.requestId, `Đã tạo học liệu "${params.title}"`);
    }
    return { id: String((data as Record<string, unknown>).id) };
  }

  async readLocalReferenceFile(fileName: string) {
    await fs.mkdir(this.referenceDir, { recursive: true });
    const safe = path.basename(fileName);
    return readReferenceFile(path.join(this.referenceDir, safe));
  }
}
