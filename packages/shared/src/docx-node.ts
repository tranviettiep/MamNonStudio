import fs from "node:fs/promises";
import path from "node:path";
import {
  buildDayDocxUint8Array,
  buildLessonDocxUint8Array,
  buildThemeDocxUint8Array,
  buildWeekDocxUint8Array,
  sanitizeVietnameseFileName,
} from "./docx-core.js";
import type { ClassProfile, DayPlan, LessonPlan, ThemePlan, WeekPlan } from "./types.js";

export async function exportLessonToDocxFile(
  lesson: LessonPlan,
  profile: ClassProfile,
  outputDir: string,
): Promise<{ filePath: string; fileName: string }> {
  await fs.mkdir(outputDir, { recursive: true });
  const datePart = lesson.date ? `${lesson.date}_` : "";
  const safeTopic = sanitizeVietnameseFileName(lesson.topic);
  const fileName = `GiaoAn_${datePart}${safeTopic}.docx`;
  const filePath = path.join(outputDir, fileName);

  const bytes = await buildLessonDocxUint8Array(lesson, profile);
  await fs.writeFile(filePath, bytes);
  return { filePath, fileName };
}

export async function exportDayToDocxFile(
  day: DayPlan,
  week: WeekPlan,
  linkedLesson: LessonPlan | null,
  profile: ClassProfile,
  outputDir: string,
): Promise<{ filePath: string; fileName: string }> {
  await fs.mkdir(outputDir, { recursive: true });
  const safeBranch = sanitizeVietnameseFileName(week.branchName || week.themeName);
  const datePart = day.date ? `${day.date}_` : "";
  const fileName = `KeHoachNgay_${datePart}Thu${day.dayOfWeek}_${safeBranch}.docx`;
  const filePath = path.join(outputDir, fileName);

  const bytes = await buildDayDocxUint8Array(day, week, linkedLesson, profile);
  await fs.writeFile(filePath, bytes);
  return { filePath, fileName };
}

export async function exportWeekToDocxFile(
  week: WeekPlan,
  lessonsById: Record<string, LessonPlan>,
  profile: ClassProfile,
  outputDir: string,
): Promise<{ filePath: string; fileName: string }> {
  await fs.mkdir(outputDir, { recursive: true });
  const safeBranch = sanitizeVietnameseFileName(week.branchName || week.themeName);
  const datePart = week.startDate ? `${week.startDate}_` : "";
  const fileName = `KeHoachTuan_${week.weekNumber}_${datePart}${safeBranch}.docx`;
  const filePath = path.join(outputDir, fileName);

  const bytes = await buildWeekDocxUint8Array(week, lessonsById, profile);
  await fs.writeFile(filePath, bytes);
  return { filePath, fileName };
}

export async function exportThemeToDocxFile(
  theme: ThemePlan,
  linkedWeeks: WeekPlan[],
  profile: ClassProfile,
  outputDir: string,
): Promise<{ filePath: string; fileName: string }> {
  await fs.mkdir(outputDir, { recursive: true });
  const safeTheme = sanitizeVietnameseFileName(theme.themeName);
  const datePart = theme.startDate ? `${theme.startDate}_` : "";
  const fileName = `KeHoachChuDe_${datePart}${safeTheme}.docx`;
  const filePath = path.join(outputDir, fileName);

  const bytes = await buildThemeDocxUint8Array(theme, linkedWeeks, profile);
  await fs.writeFile(filePath, bytes);
  return { filePath, fileName };
}
