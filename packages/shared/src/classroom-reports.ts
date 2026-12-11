import {
  AlignmentType,
  BorderStyle,
  Document,
  Packer,
  Paragraph,
  Table,
  TableCell,
  TableLayoutType,
  TableRow,
  TextRun,
  WidthType,
} from "docx";
import {
  formatShortVnDate,
  formatVietnameseDate,
  type AssessmentRating,
  type AttendanceRecord,
  type ClassProfile,
  type DayDiary,
  type Student,
  type StudentAssessment,
  type ThemePlan,
} from "./types.js";

export interface AttendanceDiarySummary {
  totalActive: number;
  presentCount: number;
  excusedCount: number;
  unexcusedCount: number;
  absentCount: number;
  diaryPatch: Pick<DayDiary, "attendance" | "absentCount" | "absentReason" | "healthStatus">;
}

/**
 * Tổng hợp kết quả điểm danh trong ngày thành đúng định dạng
 * đổ tự động sang mục VI. Nhật ký ngày của Kế hoạch ngày & bản Word.
 */
export function summarizeAttendanceForDiary(
  students: Student[],
  records: AttendanceRecord[],
): AttendanceDiarySummary {
  const activeStudents = students.filter((s) => s.isActive);
  const byStudent = new Map(records.map((r) => [r.studentId, r]));

  let presentCount = 0;
  let excusedCount = 0;
  let unexcusedCount = 0;
  const absentReasons: string[] = [];
  const healthNotes: string[] = [];

  for (const st of activeStudents) {
    const rec = byStudent.get(st.id);
    const status = rec?.status ?? "present";
    const displayName = st.nickname ? `${st.fullName} (${st.nickname})` : st.fullName;

    if (status === "present") {
      presentCount += 1;
    } else if (status === "absent_excused") {
      excusedCount += 1;
      absentReasons.push(`${displayName}: ${rec?.reason?.trim() || "Có phép"}`);
    } else {
      unexcusedCount += 1;
      absentReasons.push(`${displayName}: ${rec?.reason?.trim() || "Không phép"}`);
    }

    if (rec?.healthNote?.trim()) {
      healthNotes.push(`${displayName}: ${rec.healthNote.trim()}`);
    }
  }

  const totalActive = activeStudents.length;
  const absentCount = excusedCount + unexcusedCount;

  return {
    totalActive,
    presentCount,
    excusedCount,
    unexcusedCount,
    absentCount,
    diaryPatch: {
      attendance: totalActive > 0 ? `${presentCount}/${totalActive}` : "",
      absentCount: totalActive > 0 ? String(absentCount) : "",
      absentReason: absentReasons.length > 0 ? absentReasons.join("; ") : absentCount === 0 && totalActive > 0 ? "Không" : "",
      healthStatus: healthNotes.length > 0 ? healthNotes.join("; ") : "",
    },
  };
}

export function ratingLabelVi(rating?: AssessmentRating | string): string {
  switch (rating) {
    case "achieved":
      return "Đạt";
    case "in_progress":
      return "Đang rèn";
    case "needs_support":
      return "Cần hỗ trợ";
    default:
      return "";
  }
}

function escapeCsvCell(raw: string): string {
  const safe = raw.replace(/\r?\n/g, " ");
  if (/[",]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

/**
 * Xuất bảng Điểm danh ngày ra CSV có UTF-8 BOM (mở thẳng bằng Excel không lỗi tiếng Việt).
 */
export function buildAttendanceCsv(
  dateIso: string,
  students: Student[],
  records: AttendanceRecord[],
): string {
  const active = students.filter((s) => s.isActive);
  const byStudent = new Map(records.map((r) => [r.studentId, r]));
  const header = ["STT", "Họ và tên trẻ", "Tên gọi ở nhà", "Ngày", "Trạng thái", "Lý do vắng", "Ghi chú sức khỏe"];
  const rows = active.map((st, idx) => {
    const rec = byStudent.get(st.id);
    const status = rec?.status ?? "present";
    const statusText =
      status === "present" ? "Có mặt" : status === "absent_excused" ? "Vắng có phép" : "Vắng không phép";
    return [
      String(idx + 1),
      st.fullName,
      st.nickname,
      formatShortVnDate(dateIso) || dateIso,
      statusText,
      rec?.reason ?? "",
      rec?.healthNote ?? "",
    ];
  });

  const lines = [header, ...rows].map((row) => row.map(escapeCsvCell).join(","));
  return `\uFEFF${lines.join("\r\n")}`;
}

/**
 * Xuất bảng tổng hợp Đánh giá trẻ cuối chủ đề theo mã mục tiêu MT/CS ra Excel CSV (UTF-8 BOM).
 */
export function buildThemeAssessmentCsv(
  theme: ThemePlan,
  students: Student[],
  assessments: StudentAssessment[],
): string {
  const active = students.filter((s) => s.isActive);
  const goals = theme.goals.filter((g) => g.mtCode.trim() || g.objective.trim());
  const byKey = new Map<string, StudentAssessment>();
  for (const a of assessments) {
    if (a.assessmentType === "theme" && a.themeId === theme.id) {
      byKey.set(`${a.studentId}__${a.goalId}`, a);
    }
  }

  const goalHeaders = goals.map((g, idx) =>
    g.mtCode.trim() ? `${g.mtCode.trim()} (${g.domain})` : `MT ${idx + 1} (${g.domain})`,
  );
  const header = ["STT", "Họ và tên trẻ", ...goalHeaders, "Số mục tiêu Đạt", "Nhận xét chung"];

  const rows = active.map((st, idx) => {
    let achievedCount = 0;
    const comments: string[] = [];
    const cells = goals.map((g) => {
      const a = byKey.get(`${st.id}__${g.id}`);
      if (a?.rating === "achieved") achievedCount += 1;
      if (a?.comment?.trim()) comments.push(a.comment.trim());
      return ratingLabelVi(a?.rating);
    });
    return [
      String(idx + 1),
      st.fullName,
      ...cells,
      `${achievedCount}/${goals.length}`,
      comments.join("; "),
    ];
  });

  const lines = [header, ...rows].map((row) => row.map(escapeCsvCell).join(","));
  return `\uFEFF${lines.join("\r\n")}`;
}

/**
 * Xuất Bảng tổng hợp Đánh giá trẻ cuối chủ đề ra tệp Word (.docx) chuẩn A4 Times New Roman.
 */
export async function buildThemeAssessmentDocxBlob(
  theme: ThemePlan,
  students: Student[],
  assessments: StudentAssessment[],
  profile: ClassProfile,
): Promise<Blob> {
  const active = students.filter((s) => s.isActive);
  const goals = theme.goals.filter((g) => g.mtCode.trim() || g.objective.trim());
  const byKey = new Map<string, StudentAssessment>();
  for (const a of assessments) {
    if (a.assessmentType === "theme" && a.themeId === theme.id) {
      byKey.set(`${a.studentId}__${a.goalId}`, a);
    }
  }

  const borders = {
    top: { style: BorderStyle.SINGLE, size: 4, color: "000000" },
    bottom: { style: BorderStyle.SINGLE, size: 4, color: "000000" },
    left: { style: BorderStyle.SINGLE, size: 4, color: "000000" },
    right: { style: BorderStyle.SINGLE, size: 4, color: "000000" },
    insideHorizontal: { style: BorderStyle.SINGLE, size: 4, color: "000000" },
    insideVertical: { style: BorderStyle.SINGLE, size: 4, color: "000000" },
  };

  const p = (
    text: string,
    opts?: { bold?: boolean; italics?: boolean; align?: (typeof AlignmentType)[keyof typeof AlignmentType]; size?: number },
  ) =>
    new Paragraph({
      alignment: opts?.align ?? AlignmentType.LEFT,
      spacing: { before: 40, after: 40 },
      children: [
        new TextRun({
          text,
          font: "Times New Roman",
          size: opts?.size ?? 24,
          bold: opts?.bold,
          italics: opts?.italics,
        }),
      ],
    });

  const children: Array<Paragraph | Table> = [
    p(profile.schoolName.toUpperCase(), { bold: true, size: 26 }),
    p(`Lớp: ${profile.className}  |  Độ tuổi: ${profile.ageGroup}  |  Năm học: ${profile.schoolYear}`, {
      italics: true,
      size: 24,
    }),
    p("BẢNG TỔNG HỢP ĐÁNH GIÁ TRẺ CUỐI CHỦ ĐỀ", {
      bold: true,
      align: AlignmentType.CENTER,
      size: 28,
    }),
    p(
      `Chủ đề: ${theme.themeName}${theme.startDate && theme.endDate ? ` (${formatShortVnDate(theme.startDate)} – ${formatShortVnDate(theme.endDate)})` : ""}`,
      { italics: true, align: AlignmentType.CENTER, size: 24 },
    ),
  ];

  // Legend of MT/CS goals
  if (goals.length > 0) {
    children.push(p("I. Các mục tiêu đánh giá trong chủ đề:", { bold: true, size: 24 }));
    goals.forEach((g, idx) => {
      const code = g.mtCode.trim() || `MT${idx + 1}`;
      children.push(p(`- ${code} (${g.domain}): ${g.objective || "(Chưa nhập mô tả)"}`, { size: 22 }));
    });
  }

  children.push(p("II. Kết quả đánh giá từng trẻ:", { bold: true, size: 24 }));

  const headerCells = [
    new TableCell({ children: [p("STT", { bold: true, align: AlignmentType.CENTER, size: 22 })] }),
    new TableCell({ children: [p("Họ và tên trẻ", { bold: true, size: 22 })] }),
    ...goals.map((g, idx) =>
      new TableCell({
        children: [
          p(g.mtCode.trim() || `MT${idx + 1}`, { bold: true, align: AlignmentType.CENTER, size: 20 }),
        ],
      }),
    ),
    new TableCell({ children: [p("Nhận xét", { bold: true, size: 22 })] }),
  ];

  const dataRows = active.map((st, idx) => {
    const comments: string[] = [];
    const goalCells = goals.map((g) => {
      const a = byKey.get(`${st.id}__${g.id}`);
      if (a?.comment?.trim()) comments.push(a.comment.trim());
      return new TableCell({
        children: [p(ratingLabelVi(a?.rating) || "—", { align: AlignmentType.CENTER, size: 20 })],
      });
    });

    return new TableRow({
      cantSplit: true,
      children: [
        new TableCell({ children: [p(String(idx + 1), { align: AlignmentType.CENTER, size: 22 })] }),
        new TableCell({ children: [p(st.fullName, { size: 22 })] }),
        ...goalCells,
        new TableCell({ children: [p(comments.join("; "), { size: 20 })] }),
      ],
    });
  });

  children.push(
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      layout: TableLayoutType.AUTOFIT,
      borders,
      rows: [new TableRow({ tableHeader: true, children: headerCells }), ...dataRows],
    }),
  );

  children.push(
    p(
      `Ngày lập: ${formatVietnameseDate(new Date().toISOString().slice(0, 10))} — Giáo viên phụ trách: ${profile.teacherName || "........................"}`,
      { italics: true, align: AlignmentType.RIGHT, size: 22 },
    ),
  );

  const doc = new Document({
    sections: [
      {
        properties: {
          page: {
            size: { width: 11906, height: 16838 },
            margin: { top: 1134, bottom: 1134, left: 1417, right: 1134 },
          },
        },
        children,
      },
    ],
  });

  return Packer.toBlob(doc);
}
