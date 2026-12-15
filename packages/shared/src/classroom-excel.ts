import type * as ExcelJSType from "exceljs";
import {
  formatShortVnDate,
  type AttendanceRecord,
  type AttendanceStatus,
  type BmiStatus,
  type ClassProfile,
  type HealthCheckRound,
  type HealthMeasurement,
  type HeightStatus,
  type Student,
  type StudentGender,
  type WeightStatus,
} from "./types.js";
import {
  bmiStatusLabelVi,
  calculateBmi,
  calculateCompletedAgeMonths,
  classifyChildGrowthWho,
} from "./who-growth.js";

async function loadExcelJs(): Promise<typeof ExcelJSType> {
  const mod = (await import("exceljs")) as { default?: typeof ExcelJSType } & typeof ExcelJSType;
  return mod.default ?? mod;
}

const VN_WEEKDAYS_SHORT = ["CN", "hai", "ba", "tư", "năm", "sáu", "bảy"] as const;

export interface MonthlyMealDayColumn {
  dayNum: number;
  dateIso: string;
  weekdayShort: string;
  isWeekend: boolean;
  isExcluded: boolean;
  isMealDay: boolean;
}

export interface MonthlyMealStudentRow {
  student: Student;
  /** Value per day in month (index 0 = day 1): 1 = ăn, 0 = nghỉ, null = cuối tuần / nghỉ lễ / chưa điểm danh */
  dayValues: Array<1 | 0 | null>;
  totalMeals: number;
  absentMeals: number;
  unmarkedMeals: number;
  /** Theo đúng công thức Excel của lớp: standardMealDays - totalMeals */
  excessMeals: number;
}

export interface MonthlyMealMatrix {
  yearMonth: string;
  year: number;
  month: number;
  daysInMonth: number;
  days: MonthlyMealDayColumn[];
  standardMealDays: number;
  rows: MonthlyMealStudentRow[];
  dailyTotals: Array<number | null>;
  grandTotalMeals: number;
  grandTotalExcess: number;
}

export function getDaysInYearMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

export function buildMonthlyMealMatrix(params: {
  yearMonth: string;
  students: Student[];
  attendanceRecords: AttendanceRecord[];
  excludedDates?: string[];
}): MonthlyMealMatrix {
  const [yearStr, monthStr] = params.yearMonth.split("-");
  const year = Number(yearStr) || new Date().getFullYear();
  const month = Number(monthStr) || 1;
  const daysInMonth = getDaysInYearMonth(year, month);
  const excludedSet = new Set(params.excludedDates ?? []);

  const days: MonthlyMealDayColumn[] = [];
  for (let d = 1; d <= daysInMonth; d++) {
    const dateIso = `${year}-${String(month).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
    const dow = new Date(Date.UTC(year, month - 1, d)).getUTCDay();
    const isWeekend = dow === 0 || dow === 6;
    const isExcluded = excludedSet.has(dateIso);
    days.push({
      dayNum: d,
      dateIso,
      weekdayShort: VN_WEEKDAYS_SHORT[dow],
      isWeekend,
      isExcluded,
      isMealDay: !isWeekend && !isExcluded,
    });
  }

  const standardMealDays = days.filter((d) => d.isMealDay).length;
  const prefix = `${year}-${String(month).padStart(2, "0")}-`;
  const recMap = new Map<string, AttendanceStatus>();
  for (const r of params.attendanceRecords) {
    if (r.attendanceDate.startsWith(prefix)) {
      recMap.set(`${r.studentId}|${r.attendanceDate}`, r.status);
    }
  }

  const activeStudents = params.students.filter((s) => s.isActive);
  const dailyTotals: Array<number | null> = days.map((d) => (d.isMealDay ? 0 : null));

  const rows: MonthlyMealStudentRow[] = activeStudents.map((student) => {
    let totalMeals = 0;
    let absentMeals = 0;
    let unmarkedMeals = 0;
    const dayValues: Array<1 | 0 | null> = days.map((day, idx) => {
      if (!day.isMealDay) return null;
      const status = recMap.get(`${student.id}|${day.dateIso}`);
      if (!status) {
        unmarkedMeals += 1;
        return null;
      }
      if (status === "present") {
        totalMeals += 1;
        dailyTotals[idx] = (dailyTotals[idx] ?? 0) + 1;
        return 1;
      }
      absentMeals += 1;
      return 0;
    });

    return {
      student,
      dayValues,
      totalMeals,
      absentMeals,
      unmarkedMeals,
      excessMeals: Math.max(0, standardMealDays - totalMeals),
    };
  });

  const grandTotalMeals = rows.reduce((sum, r) => sum + r.totalMeals, 0);
  const grandTotalExcess = rows.reduce((sum, r) => sum + r.excessMeals, 0);

  return {
    yearMonth: `${year}-${String(month).padStart(2, "0")}`,
    year,
    month,
    daysInMonth,
    days,
    standardMealDays,
    rows,
    dailyTotals,
    grandTotalMeals,
    grandTotalExcess,
  };
}

export interface HealthRoundSummary {
  totalActive: number;
  measuredCount: number;
  bmiMeasuredCount: number;
  weightNormal: number;
  underweight: number;
  heightNormal: number;
  stunted: number;
  severelyWasted: number;
  wasted: number;
  bmiNormal: number;
  riskOverweight: number;
  overweight: number;
  obese: number;
  pct: {
    weightNormal: number;
    underweight: number;
    heightNormal: number;
    stunted: number;
    severelyWasted: number;
    wasted: number;
    bmiNormal: number;
    riskOverweight: number;
    overweight: number;
    obese: number;
  };
}

export function summarizeHealthRound(
  students: Student[],
  measurements: HealthMeasurement[],
): HealthRoundSummary {
  const activeIds = new Set(students.filter((s) => s.isActive).map((s) => s.id));
  let measuredCount = 0;
  let bmiMeasuredCount = 0;
  let weightNormal = 0;
  let underweight = 0;
  let heightNormal = 0;
  let stunted = 0;
  let severelyWasted = 0;
  let wasted = 0;
  let bmiNormal = 0;
  let riskOverweight = 0;
  let overweight = 0;
  let obese = 0;

  for (const m of measurements) {
    if (!activeIds.has(m.studentId)) continue;
    const hasWeight = typeof m.weightKg === "number" && m.weightKg > 0;
    const hasHeight = typeof m.heightCm === "number" && m.heightCm > 0;
    const hasData = hasWeight || hasHeight;
    if (!hasData) continue;
    measuredCount += 1;
    if (m.weightStatus === "normal") weightNormal += 1;
    if (m.weightStatus === "underweight") underweight += 1;
    if (m.heightStatus === "normal") heightNormal += 1;
    if (m.heightStatus === "stunted") stunted += 1;

    const hasBmiData =
      (hasWeight && hasHeight) ||
      (m.bmiStatus !== "none" && m.bmiStatus !== "normal");
    if (hasBmiData && m.bmiStatus !== "none") {
      bmiMeasuredCount += 1;
      if (m.bmiStatus === "severely_wasted") severelyWasted += 1;
      else if (m.bmiStatus === "wasted") wasted += 1;
      else if (m.bmiStatus === "normal") bmiNormal += 1;
      else if (m.bmiStatus === "risk_overweight") riskOverweight += 1;
      else if (m.bmiStatus === "overweight") overweight += 1;
      else if (m.bmiStatus === "obese") obese += 1;
    }
  }

  const ratio = (n: number) =>
    measuredCount > 0 ? Number(((n / measuredCount) * 100).toFixed(1)) : 0;
  const bmiDenom = bmiMeasuredCount > 0 ? bmiMeasuredCount : measuredCount;
  const bmiRatio = (n: number) =>
    bmiDenom > 0 ? Number(((n / bmiDenom) * 100).toFixed(1)) : 0;

  return {
    totalActive: activeIds.size,
    measuredCount,
    bmiMeasuredCount,
    weightNormal,
    underweight,
    heightNormal,
    stunted,
    severelyWasted,
    wasted,
    bmiNormal,
    riskOverweight,
    overweight,
    obese,
    pct: {
      weightNormal: ratio(weightNormal),
      underweight: ratio(underweight),
      heightNormal: ratio(heightNormal),
      stunted: ratio(stunted),
      severelyWasted: bmiRatio(severelyWasted),
      wasted: bmiRatio(wasted),
      bmiNormal: bmiRatio(bmiNormal),
      riskOverweight: bmiRatio(riskOverweight),
      overweight: ratio(overweight),
      obese: ratio(obese),
    },
  };
}

const THIN_BORDER: Partial<ExcelJSType.Borders> = {
  top: { style: "thin", color: { argb: "FF000000" } },
  left: { style: "thin", color: { argb: "FF000000" } },
  bottom: { style: "thin", color: { argb: "FF000000" } },
  right: { style: "thin", color: { argb: "FF000000" } },
};

function colIndexToLetter(col: number): string {
  let n = col;
  let letters = "";
  while (n > 0) {
    const rem = (n - 1) % 26;
    letters = String.fromCharCode(65 + rem) + letters;
    n = Math.floor((n - 1) / 26);
  }
  return letters;
}

function sanitizeSheetName(name: string): string {
  return name.replace(/[\\/*?:[\]]/g, " ").trim().slice(0, 31) || "Sheet1";
}

/**
 * Xuất Excel Sổ Điểm Danh & Công Ăn Tháng chuẩn đúng mẫu lớp 5A4 (`T11`)
 */
export async function buildMonthlyAttendanceXlsxBuffer(params: {
  matrix: MonthlyMealMatrix;
  profile: ClassProfile;
  schoolYearName: string;
}): Promise<Uint8Array> {
  const ExcelJS = await loadExcelJs();
  const { matrix, profile, schoolYearName } = params;
  const wb = new ExcelJS.Workbook();
  wb.creator = "MamNonStudio";
  wb.created = new Date();

  const ws = wb.addWorksheet(sanitizeSheetName(`T${matrix.month}`), {
    pageSetup: {
      orientation: "landscape",
      paperSize: 9, // A4
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 1,
    },
  });

  // Column widths: A=STT, B=Name, C..AG=31 days, AH=Tổng công ăn, AI=Công ăn thừa
  ws.getColumn(1).width = 5;
  ws.getColumn(2).width = 25;
  for (let c = 3; c <= 33; c++) {
    ws.getColumn(c).width = 4.2;
  }
  ws.getColumn(34).width = 10;
  ws.getColumn(35).width = 10;

  // Row 1: Title merged A1:AI1
  ws.mergeCells("A1:AI1");
  const titleCell = ws.getCell("A1");
  titleCell.value = `DANH SÁCH ĐIỂM DANH T${matrix.month}/${matrix.year}\nLỚP ${profile.className.toUpperCase()}\nNĂM HỌC ${schoolYearName}`;
  titleCell.font = { name: "Times New Roman", size: 13, bold: true };
  titleCell.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
  ws.getRow(1).height = 54;

  // Row 2 & 3: Headers
  ws.mergeCells("A2:A3");
  ws.mergeCells("B2:B3");
  ws.mergeCells("AH2:AH3");
  ws.mergeCells("AI2:AI3");
  ws.getCell("A2").value = "STT";
  ws.getCell("B2").value = "Họ và tên trẻ";
  ws.getCell("AH2").value = "Tổng \ncông ăn";
  ws.getCell("AI2").value = "Công ăn thừa";

  for (let d = 1; d <= 31; d++) {
    const col = 2 + d;
    const dayInfo = matrix.days[d - 1];
    const r2 = ws.getCell(2, col);
    const r3 = ws.getCell(3, col);
    if (dayInfo) {
      r2.value = dayInfo.weekdayShort;
      r3.value = dayInfo.dayNum;
      if (dayInfo.isWeekend) {
        r2.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF1F5F9" } };
        r3.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF1F5F9" } };
      } else if (dayInfo.isExcluded) {
        r2.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFEF3C7" } };
        r3.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFEF3C7" } };
      }
    }
  }

  for (const rowIdx of [2, 3]) {
    const row = ws.getRow(rowIdx);
    row.height = 20;
    for (let c = 1; c <= 35; c++) {
      const cell = row.getCell(c);
      cell.font = { name: "Times New Roman", size: 10, bold: true };
      cell.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
      cell.border = THIN_BORDER;
    }
  }

  // Student rows starting at row 4
  const startRow = 4;
  matrix.rows.forEach((stRow, idx) => {
    const rIdx = startRow + idx;
    const row = ws.getRow(rIdx);
    row.height = 20;

    const cStt = row.getCell(1);
    cStt.value = idx + 1;
    cStt.alignment = { horizontal: "center", vertical: "middle" };

    const cName = row.getCell(2);
    cName.value = stRow.student.fullName;
    cName.alignment = { horizontal: "left", vertical: "middle" };

    for (let d = 1; d <= 31; d++) {
      const col = 2 + d;
      const cell = row.getCell(col);
      const val = stRow.dayValues[d - 1] ?? null;
      if (val !== null) {
        cell.value = val;
        if (val === 0) {
          cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF00FF00" } };
        }
      }
      cell.alignment = { horizontal: "center", vertical: "middle" };
    }

    const cTotal = row.getCell(34);
    cTotal.value = { formula: `SUM(C${rIdx}:AG${rIdx})`, result: stRow.totalMeals };
    cTotal.alignment = { horizontal: "center", vertical: "middle" };

    const cExcess = row.getCell(35);
    cExcess.value = {
      formula: `(${matrix.standardMealDays}-AH${rIdx})`,
      result: stRow.excessMeals,
    };
    cExcess.alignment = { horizontal: "center", vertical: "middle" };

    for (let c = 1; c <= 35; c++) {
      const cell = row.getCell(c);
      cell.font = { name: "Times New Roman", size: 11, bold: c >= 34 };
      cell.border = THIN_BORDER;
    }
  });

  const lastStudentRow = Math.max(startRow, startRow + matrix.rows.length - 1);
  const sumRowIdx = lastStudentRow + 1;
  const sumRow = ws.getRow(sumRowIdx);
  sumRow.height = 22;

  sumRow.getCell(2).value = "Tổng";
  sumRow.getCell(2).alignment = { horizontal: "center", vertical: "middle" };

  for (let d = 1; d <= 31; d++) {
    const col = 2 + d;
    const colLetter = colIndexToLetter(col);
    const total = matrix.dailyTotals[d - 1];
    sumRow.getCell(col).value = {
      formula: `SUM(${colLetter}${startRow}:${colLetter}${lastStudentRow})`,
      result: total ?? 0,
    };
    sumRow.getCell(col).alignment = { horizontal: "center", vertical: "middle" };
  }

  sumRow.getCell(34).value = {
    formula: `SUM(C${sumRowIdx}:AG${sumRowIdx})`,
    result: matrix.grandTotalMeals,
  };
  sumRow.getCell(34).alignment = { horizontal: "center", vertical: "middle" };

  sumRow.getCell(35).value = {
    formula: `SUM(AI${startRow}:AI${lastStudentRow})`,
    result: matrix.grandTotalExcess,
  };
  sumRow.getCell(35).alignment = { horizontal: "center", vertical: "middle" };

  for (let c = 1; c <= 35; c++) {
    const cell = sumRow.getCell(c);
    cell.font = { name: "Times New Roman", size: 11, bold: true };
    cell.border = THIN_BORDER;
  }

  // Signature block
  const sigTitleRow = sumRowIdx + 3;
  const sigNameRow = sigTitleRow + 4;
  ws.mergeCells(`AC${sigTitleRow}:AI${sigTitleRow}`);
  ws.getCell(`AC${sigTitleRow}`).value = "Giáo viên chủ nhiệm";
  ws.getCell(`AC${sigTitleRow}`).font = { name: "Times New Roman", size: 11, bold: true };
  ws.getCell(`AC${sigTitleRow}`).alignment = { horizontal: "center", vertical: "middle" };

  ws.mergeCells(`AC${sigNameRow}:AI${sigNameRow}`);
  ws.getCell(`AC${sigNameRow}`).value = profile.teacherName || "";
  ws.getCell(`AC${sigNameRow}`).font = { name: "Times New Roman", size: 11, bold: true };
  ws.getCell(`AC${sigNameRow}`).alignment = { horizontal: "center", vertical: "middle" };

  const buf = await wb.xlsx.writeBuffer();
  return new Uint8Array(buf);
}

export async function buildMonthlyAttendanceXlsxBlob(params: {
  matrix: MonthlyMealMatrix;
  profile: ClassProfile;
  schoolYearName: string;
}): Promise<Blob> {
  const bytes = await buildMonthlyAttendanceXlsxBuffer(params);
  return new Blob([bytes.buffer as ArrayBuffer], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
}

function bmiStatusExcelFillArgb(status: BmiStatus): string | null {
  switch (status) {
    case "severely_wasted":
      return "FFFEE2E2"; // rose-100
    case "wasted":
      return "FFFFEDD5"; // orange-100
    case "normal":
      return "FFDCFCE7"; // green-100
    case "risk_overweight":
      return "FFFEF9C3"; // yellow-100
    case "overweight":
      return "FFEDE9FE"; // violet-100
    case "obese":
      return "FFFCE7F3"; // pink-100
    default:
      return null;
  }
}

/**
 * Xuất Excel Bảng Kết Quả Cân Đo Sức Khỏe:
 * - Sheet 1 (`<LỚP> LẦN <N>`): giữ nguyên mẫu 13 cột hành chính chuẩn sổ cân đo.
 * - Sheet 2 (`Đánh giá BMI`): bảng phân tích BMI-for-age WHO 2006/2007 chi tiết + tổng hợp 6 mức.
 */
export async function buildHealthCheckXlsxBuffer(params: {
  round: HealthCheckRound;
  students: Student[];
  measurements: HealthMeasurement[];
  profile: ClassProfile;
  schoolYearName: string;
  previousMeasurements?: HealthMeasurement[];
  previousRoundNumber?: number;
}): Promise<Uint8Array> {
  const ExcelJS = await loadExcelJs();
  const {
    round,
    students,
    measurements,
    profile,
    schoolYearName,
    previousMeasurements,
    previousRoundNumber,
  } = params;
  const wb = new ExcelJS.Workbook();
  wb.creator = "MamNonStudio";
  wb.created = new Date();

  const sheetTitle = sanitizeSheetName(
    `${profile.className.toUpperCase()} LẦN ${round.roundNumber}`,
  );
  const ws = wb.addWorksheet(sheetTitle, {
    pageSetup: {
      orientation: "portrait",
      paperSize: 9,
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
    },
  });

  const widths = [5.5, 24, 12.5, 9.5, 8.5, 9.5, 11, 9.5, 9.5, 11, 9.5, 10, 9.5];
  widths.forEach((w, idx) => {
    ws.getColumn(idx + 1).width = w;
  });

  // Rows 2-3: Authority & School
  ws.mergeCells("A2:E2");
  ws.getCell("A2").value = (round.authorityName || "UBND PHƯỜNG / XÃ").toUpperCase();
  ws.getCell("A2").font = { name: "Times New Roman", size: 11, bold: true };
  ws.getCell("A2").alignment = { horizontal: "center", vertical: "middle" };

  ws.mergeCells("A3:E3");
  ws.getCell("A3").value = (profile.schoolName || "TRƯỜNG MẦM NON").toUpperCase();
  ws.getCell("A3").font = { name: "Times New Roman", size: 11, bold: true };
  ws.getCell("A3").alignment = { horizontal: "center", vertical: "middle" };

  // Rows 5-6: Main Title & Subtitle
  const [cy, cm, cd] = round.checkDate.split("-");
  const defaultTitle = `KẾT QUẢ CÂN ĐO SỨC KHỎE THÁNG ${Number(cm)}/${cy}`;
  ws.mergeCells("A5:M5");
  ws.getCell("A5").value = (round.title || defaultTitle).toUpperCase();
  ws.getCell("A5").font = { name: "Times New Roman", size: 14, bold: true };
  ws.getCell("A5").alignment = { horizontal: "center", vertical: "middle" };
  ws.getRow(5).height = 24;

  const campusPart = round.campusName ? ` - ${round.campusName}` : "";
  ws.mergeCells("A6:M6");
  ws.getCell("A6").value = `Lớp ${profile.className}${campusPart} - Năm học ${schoolYearName}`;
  ws.getCell("A6").font = { name: "Times New Roman", size: 12, bold: true, italic: true };
  ws.getCell("A6").alignment = { horizontal: "center", vertical: "middle" };
  ws.getRow(6).height = 20;

  // Rows 8-10: Exact 3-row merged headers
  ws.mergeCells("A8:A10");
  ws.mergeCells("B8:B10");
  ws.mergeCells("C8:C10");
  ws.mergeCells("D8:D10");
  ws.mergeCells("E8:E10");
  ws.mergeCells("F8:H8");
  ws.mergeCells("F9:F10");
  ws.mergeCells("G9:H9");
  ws.mergeCells("I8:K8");
  ws.mergeCells("I9:I10");
  ws.mergeCells("J9:K9");
  ws.mergeCells("L8:M9");

  ws.getCell("A8").value = "STT";
  ws.getCell("B8").value = "Họ và tên";
  ws.getCell("C8").value = "Ngày sinh";
  ws.getCell("D8").value = "Tháng tuổi";
  ws.getCell("E8").value = "Giới tính";
  ws.getCell("F8").value = "Cân nặng";
  ws.getCell("F9").value = "Nặng (kg)";
  ws.getCell("G9").value = "Kết quả";
  ws.getCell("G10").value = "Bình thường";
  ws.getCell("H10").value = "SDDTNC";
  ws.getCell("I8").value = "Chiều cao";
  ws.getCell("I9").value = "Cao (cm)";
  ws.getCell("J9").value = "Kết quả";
  ws.getCell("J10").value = "Bình thường";
  ws.getCell("K10").value = "SDDTTC";
  ws.getCell("L8").value = "Thừa cân/ Béo phì";
  ws.getCell("L10").value = "Thừa cân";
  ws.getCell("M10").value = "Béo phì";

  for (const rIdx of [8, 9, 10]) {
    const row = ws.getRow(rIdx);
    row.height = rIdx === 10 ? 24 : 20;
    for (let c = 1; c <= 13; c++) {
      const cell = row.getCell(c);
      cell.font = { name: "Times New Roman", size: 11, bold: true };
      cell.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
      cell.border = THIN_BORDER;
      cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF8FAFC" } };
    }
  }

  // Student rows starting at row 11
  const activeStudents = students.filter((s) => s.isActive);
  const measByStudent = new Map(measurements.map((m) => [m.studentId, m]));
  const startRow = 11;

  activeStudents.forEach((st, idx) => {
    const rIdx = startRow + idx;
    const row = ws.getRow(rIdx);
    row.height = 20;
    const m = measByStudent.get(st.id);
    const ageMonths = calculateCompletedAgeMonths(st.birthDate, round.checkDate);

    row.getCell(1).value = idx + 1;
    row.getCell(2).value = st.fullName;
    row.getCell(3).value = formatShortVnDate(st.birthDate);
    if (ageMonths !== null) row.getCell(4).value = ageMonths;
    row.getCell(5).value = st.gender === "nam" ? "Nam" : st.gender === "nu" ? "Nữ" : "";

    if (m) {
      if (typeof m.weightKg === "number" && m.weightKg > 0) row.getCell(6).value = m.weightKg;
      if (m.weightStatus === "normal") row.getCell(7).value = "x";
      if (m.weightStatus === "underweight") row.getCell(8).value = "x";
      if (typeof m.heightCm === "number" && m.heightCm > 0) row.getCell(9).value = m.heightCm;
      if (m.heightStatus === "normal") row.getCell(10).value = "x";
      if (m.heightStatus === "stunted") row.getCell(11).value = "x";
      if (m.bmiStatus === "overweight") row.getCell(12).value = "x";
      if (m.bmiStatus === "obese") row.getCell(13).value = "x";
    }

    for (let c = 1; c <= 13; c++) {
      const cell = row.getCell(c);
      cell.font = { name: "Times New Roman", size: 11 };
      cell.alignment = {
        horizontal: c === 2 ? "left" : "center",
        vertical: "middle",
      };
      cell.border = THIN_BORDER;
    }
  });

  const lastStudentRow = Math.max(startRow, startRow + activeStudents.length - 1);
  const summary = summarizeHealthRound(activeStudents, measurements);

  // Summary count row + percentage row
  const countRowIdx = lastStudentRow + 1;
  const pctRowIdx = lastStudentRow + 2;

  ws.mergeCells(`A${countRowIdx}:E${countRowIdx}`);
  ws.getCell(`A${countRowIdx}`).value = `Tổng số (đã cân đo: ${summary.measuredCount}/${summary.totalActive})`;
  ws.mergeCells(`A${pctRowIdx}:E${pctRowIdx}`);
  ws.getCell(`A${pctRowIdx}`).value = "Tỷ lệ (%)";

  const statusCols: Array<{ col: number; letter: string; count: number; pct: number }> = [
    { col: 7, letter: "G", count: summary.weightNormal, pct: summary.pct.weightNormal },
    { col: 8, letter: "H", count: summary.underweight, pct: summary.pct.underweight },
    { col: 10, letter: "J", count: summary.heightNormal, pct: summary.pct.heightNormal },
    { col: 11, letter: "K", count: summary.stunted, pct: summary.pct.stunted },
    { col: 12, letter: "L", count: summary.overweight, pct: summary.pct.overweight },
    { col: 13, letter: "M", count: summary.obese, pct: summary.pct.obese },
  ];

  for (const item of statusCols) {
    ws.getCell(countRowIdx, item.col).value = {
      formula: `COUNTIF(${item.letter}${startRow}:${item.letter}${lastStudentRow},"x")`,
      result: item.count,
    };
    ws.getCell(pctRowIdx, item.col).value = `${item.pct}%`;
  }

  for (const rIdx of [countRowIdx, pctRowIdx]) {
    const row = ws.getRow(rIdx);
    row.height = 20;
    for (let c = 1; c <= 13; c++) {
      const cell = row.getCell(c);
      cell.font = { name: "Times New Roman", size: 11, bold: true };
      cell.alignment = { horizontal: "center", vertical: "middle" };
      cell.border = THIN_BORDER;
    }
  }

  // Date & Signatures
  const dateRowIdx = pctRowIdx + 2;
  const sigHeaderRowIdx = dateRowIdx + 1;
  const sigNameRowIdx = sigHeaderRowIdx + 4;

  const loc = round.locationName || "";
  const datePrefix = loc ? `${loc}, ngày` : "Ngày";
  ws.mergeCells(`E${dateRowIdx}:M${dateRowIdx}`);
  ws.getCell(`E${dateRowIdx}`).value = `${datePrefix} ${Number(cd)} tháng ${Number(cm)} năm ${cy}`;
  ws.getCell(`E${dateRowIdx}`).font = { name: "Times New Roman", size: 11, italic: true };
  ws.getCell(`E${dateRowIdx}`).alignment = { horizontal: "center", vertical: "middle" };

  ws.mergeCells(`A${sigHeaderRowIdx}:D${sigHeaderRowIdx}`);
  ws.getCell(`A${sigHeaderRowIdx}`).value = "Hiệu trưởng";
  ws.getCell(`A${sigHeaderRowIdx}`).font = { name: "Times New Roman", size: 11, bold: true };
  ws.getCell(`A${sigHeaderRowIdx}`).alignment = { horizontal: "center", vertical: "middle" };

  ws.mergeCells(`E${sigHeaderRowIdx}:M${sigHeaderRowIdx}`);
  ws.getCell(`E${sigHeaderRowIdx}`).value = "Giáo viên chủ nhiệm";
  ws.getCell(`E${sigHeaderRowIdx}`).font = { name: "Times New Roman", size: 11, bold: true };
  ws.getCell(`E${sigHeaderRowIdx}`).alignment = { horizontal: "center", vertical: "middle" };

  ws.mergeCells(`A${sigNameRowIdx}:D${sigNameRowIdx}`);
  ws.getCell(`A${sigNameRowIdx}`).value = round.principalName || "";
  ws.getCell(`A${sigNameRowIdx}`).font = { name: "Times New Roman", size: 11, bold: true };
  ws.getCell(`A${sigNameRowIdx}`).alignment = { horizontal: "center", vertical: "middle" };

  ws.mergeCells(`E${sigNameRowIdx}:M${sigNameRowIdx}`);
  ws.getCell(`E${sigNameRowIdx}`).value = profile.teacherName || "";
  ws.getCell(`E${sigNameRowIdx}`).font = { name: "Times New Roman", size: 11, bold: true };
  ws.getCell(`E${sigNameRowIdx}`).alignment = { horizontal: "center", vertical: "middle" };

  // === SHEET 2: ĐÁNH GIÁ CHỈ SỐ BMI THEO TUỔI (WHO 2006/2007) ===
  const wsBmi = wb.addWorksheet("Đánh giá BMI", {
    pageSetup: {
      orientation: "landscape",
      paperSize: 9,
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
    },
  });

  const bmiWidths = [5.5, 24, 12, 9.5, 8.5, 9.5, 9.5, 10.5, 11, 14, 18, 22];
  bmiWidths.forEach((w, idx) => {
    wsBmi.getColumn(idx + 1).width = w;
  });

  wsBmi.mergeCells("A2:E2");
  wsBmi.getCell("A2").value = (round.authorityName || "UBND PHƯỜNG / XÃ").toUpperCase();
  wsBmi.getCell("A2").font = { name: "Times New Roman", size: 11, bold: true };
  wsBmi.getCell("A2").alignment = { horizontal: "center", vertical: "middle" };

  wsBmi.mergeCells("A3:E3");
  wsBmi.getCell("A3").value = (profile.schoolName || "TRƯỜNG MẦM NON").toUpperCase();
  wsBmi.getCell("A3").font = { name: "Times New Roman", size: 11, bold: true };
  wsBmi.getCell("A3").alignment = { horizontal: "center", vertical: "middle" };

  wsBmi.mergeCells("A5:L5");
  wsBmi.getCell("A5").value = `BẢNG ĐÁNH GIÁ CHỈ SỐ BMI THEO TUỔI — LẦN ${round.roundNumber}`;
  wsBmi.getCell("A5").font = { name: "Times New Roman", size: 14, bold: true };
  wsBmi.getCell("A5").alignment = { horizontal: "center", vertical: "middle" };
  wsBmi.getRow(5).height = 24;

  wsBmi.mergeCells("A6:L6");
  wsBmi.getCell("A6").value = `Lớp ${profile.className}${campusPart} - Ngày cân đo: ${formatShortVnDate(round.checkDate)} - Năm học ${schoolYearName} (Chuẩn WHO 2006/2007)`;
  wsBmi.getCell("A6").font = { name: "Times New Roman", size: 11, italic: true };
  wsBmi.getCell("A6").alignment = { horizontal: "center", vertical: "middle" };
  wsBmi.getRow(6).height = 20;

  const bmiHeaders = [
    "STT",
    "Họ và tên",
    "Ngày sinh",
    "Tháng tuổi",
    "Giới tính",
    "Nặng (kg)",
    "Cao (cm)",
    "Chỉ số BMI",
    "Z-score (SD)",
    "BMI chuẩn theo tuổi",
    "Phân loại BMI",
    previousRoundNumber ? `ΔBMI so Lần ${previousRoundNumber} / Ghi chú` : "Ghi chú",
  ];

  const bmiHeaderRow = wsBmi.getRow(8);
  bmiHeaderRow.height = 28;
  bmiHeaders.forEach((h, i) => {
    const cell = bmiHeaderRow.getCell(i + 1);
    cell.value = h;
    cell.font = { name: "Times New Roman", size: 11, bold: true };
    cell.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
    cell.border = THIN_BORDER;
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF1F5F9" } };
  });

  const prevMeasMap = new Map(
    (previousMeasurements ?? []).map((pm) => [pm.studentId, pm]),
  );
  const bmiStartRow = 9;

  activeStudents.forEach((st, idx) => {
    const rIdx = bmiStartRow + idx;
    const row = wsBmi.getRow(rIdx);
    row.height = 21;
    const m = measByStudent.get(st.id);
    const prev = prevMeasMap.get(st.id);
    const completedAge = calculateCompletedAgeMonths(st.birthDate, round.checkDate);
    const who = classifyChildGrowthWho({
      gender: st.gender,
      birthDate: st.birthDate,
      checkDate: round.checkDate,
      weightKg: m?.weightKg ?? null,
      heightCm: m?.heightCm ?? null,
    });
    const effectiveStatus: BmiStatus =
      m && m.manualOverride
        ? m.bmiStatus
        : who.bmi !== null
          ? who.bmiStatus
          : m?.bmiStatus ?? "none";

    const prevBmi = prev ? calculateBmi(prev.weightKg, prev.heightCm) : null;
    const deltaBmi =
      who.bmi !== null && prevBmi !== null
        ? Number((who.bmi - prevBmi).toFixed(2))
        : null;

    row.getCell(1).value = idx + 1;
    row.getCell(2).value = st.fullName;
    row.getCell(3).value = formatShortVnDate(st.birthDate);
    if (completedAge !== null) row.getCell(4).value = completedAge;
    row.getCell(5).value = st.gender === "nam" ? "Nam" : st.gender === "nu" ? "Nữ" : "";

    if (typeof m?.weightKg === "number" && m.weightKg > 0) {
      row.getCell(6).value = m.weightKg;
    }
    if (typeof m?.heightCm === "number" && m.heightCm > 0) {
      row.getCell(7).value = m.heightCm;
    }
    if (who.bmi !== null) {
      row.getCell(8).value = {
        formula: `IF(AND(F${rIdx}>0,G${rIdx}>0),ROUND(F${rIdx}/((G${rIdx}/100)^2),2),"")`,
        result: who.bmi,
      };
      row.getCell(8).numFmt = "0.00";
    }
    if (who.bmiZScore !== null) {
      row.getCell(9).value =
        who.bmiZScore >= 0 ? `+${who.bmiZScore.toFixed(2)}` : who.bmiZScore.toFixed(2);
    }
    if (who.bmiThresholds) {
      row.getCell(10).value = `${who.bmiThresholds.normalMin.toFixed(1)} – ${who.bmiThresholds.normalMax.toFixed(1)}`;
    }
    if (effectiveStatus !== "none") {
      row.getCell(11).value = bmiStatusLabelVi(effectiveStatus);
      const fillArgb = bmiStatusExcelFillArgb(effectiveStatus);
      if (fillArgb) {
        row.getCell(11).fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: fillArgb },
        };
      }
    }

    const noteParts: string[] = [];
    if (deltaBmi !== null) {
      noteParts.push(`${deltaBmi >= 0 ? "+" : ""}${deltaBmi.toFixed(2)}`);
    }
    if (m?.note?.trim()) noteParts.push(m.note.trim());
    row.getCell(12).value = noteParts.join(" | ");

    for (let c = 1; c <= 12; c++) {
      const cell = row.getCell(c);
      cell.font = {
        name: "Times New Roman",
        size: 11,
        bold: c === 8 || c === 11,
      };
      cell.alignment = {
        horizontal: c === 2 || c === 12 ? "left" : "center",
        vertical: "middle",
        wrapText: c === 12,
      };
      cell.border = THIN_BORDER;
    }
  });

  const bmiLastRow = Math.max(bmiStartRow, bmiStartRow + activeStudents.length - 1);

  // Bảng tổng hợp 6 mức BMI ở cuối Sheet 2
  const sumTitleRow = bmiLastRow + 2;
  wsBmi.mergeCells(`B${sumTitleRow}:E${sumTitleRow}`);
  wsBmi.getCell(`B${sumTitleRow}`).value = `TỔNG HỢP PHÂN LOẠI BMI (Đã đánh giá BMI: ${summary.bmiMeasuredCount}/${summary.totalActive})`;
  wsBmi.getCell(`B${sumTitleRow}`).font = { name: "Times New Roman", size: 11, bold: true };
  wsBmi.getCell(`B${sumTitleRow}`).alignment = { horizontal: "left", vertical: "middle" };

  const sumHeaderIdx = sumTitleRow + 1;
  wsBmi.mergeCells(`B${sumHeaderIdx}:C${sumHeaderIdx}`);
  wsBmi.getCell(`B${sumHeaderIdx}`).value = "Mức phân loại BMI";
  wsBmi.getCell(`D${sumHeaderIdx}`).value = "Số trẻ";
  wsBmi.getCell(`E${sumHeaderIdx}`).value = "Tỷ lệ (%)";
  for (const c of [2, 3, 4, 5]) {
    const cell = wsBmi.getRow(sumHeaderIdx).getCell(c);
    cell.font = { name: "Times New Roman", size: 11, bold: true };
    cell.alignment = { horizontal: "center", vertical: "middle" };
    cell.border = THIN_BORDER;
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF1F5F9" } };
  }

  const bmiSummaryItems: Array<{ status: BmiStatus; count: number; pct: number }> = [
    { status: "severely_wasted", count: summary.severelyWasted, pct: summary.pct.severelyWasted },
    { status: "wasted", count: summary.wasted, pct: summary.pct.wasted },
    { status: "normal", count: summary.bmiNormal, pct: summary.pct.bmiNormal },
    { status: "risk_overweight", count: summary.riskOverweight, pct: summary.pct.riskOverweight },
    { status: "overweight", count: summary.overweight, pct: summary.pct.overweight },
    { status: "obese", count: summary.obese, pct: summary.pct.obese },
  ];

  bmiSummaryItems.forEach((item, i) => {
    const rIdx = sumHeaderIdx + 1 + i;
    const label = bmiStatusLabelVi(item.status);
    wsBmi.mergeCells(`B${rIdx}:C${rIdx}`);
    wsBmi.getCell(`B${rIdx}`).value = label;
    wsBmi.getCell(`D${rIdx}`).value = {
      formula: `COUNTIF(K${bmiStartRow}:K${bmiLastRow},"${label}")`,
      result: item.count,
    };
    wsBmi.getCell(`E${rIdx}`).value = `${item.pct}%`;

    const fillArgb = bmiStatusExcelFillArgb(item.status);
    for (const c of [2, 3, 4, 5]) {
      const cell = wsBmi.getRow(rIdx).getCell(c);
      cell.font = { name: "Times New Roman", size: 11, bold: c === 4 };
      cell.alignment = { horizontal: c <= 3 ? "left" : "center", vertical: "middle" };
      cell.border = THIN_BORDER;
      if (c <= 3 && fillArgb) {
        cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: fillArgb } };
      }
    }
  });

  // Signature block on Sheet 2 (aligned right alongside summary table)
  const bmiDateRow = sumHeaderIdx;
  const bmiSigHeaderRow = sumHeaderIdx + 1;
  const bmiSigNameRow = bmiSigHeaderRow + 4;

  wsBmi.mergeCells(`H${bmiDateRow}:L${bmiDateRow}`);
  wsBmi.getCell(`H${bmiDateRow}`).value = `${datePrefix} ${Number(cd)} tháng ${Number(cm)} năm ${cy}`;
  wsBmi.getCell(`H${bmiDateRow}`).font = { name: "Times New Roman", size: 11, italic: true };
  wsBmi.getCell(`H${bmiDateRow}`).alignment = { horizontal: "center", vertical: "middle" };

  wsBmi.mergeCells(`H${bmiSigHeaderRow}:L${bmiSigHeaderRow}`);
  wsBmi.getCell(`H${bmiSigHeaderRow}`).value = "Giáo viên chủ nhiệm";
  wsBmi.getCell(`H${bmiSigHeaderRow}`).font = { name: "Times New Roman", size: 11, bold: true };
  wsBmi.getCell(`H${bmiSigHeaderRow}`).alignment = { horizontal: "center", vertical: "middle" };

  wsBmi.mergeCells(`H${bmiSigNameRow}:L${bmiSigNameRow}`);
  wsBmi.getCell(`H${bmiSigNameRow}`).value = profile.teacherName || "";
  wsBmi.getCell(`H${bmiSigNameRow}`).font = { name: "Times New Roman", size: 11, bold: true };
  wsBmi.getCell(`H${bmiSigNameRow}`).alignment = { horizontal: "center", vertical: "middle" };

  const buf = await wb.xlsx.writeBuffer();
  return new Uint8Array(buf);
}

export async function buildHealthCheckXlsxBlob(params: {
  round: HealthCheckRound;
  students: Student[];
  measurements: HealthMeasurement[];
  profile: ClassProfile;
  schoolYearName: string;
  previousMeasurements?: HealthMeasurement[];
  previousRoundNumber?: number;
}): Promise<Blob> {
  const bytes = await buildHealthCheckXlsxBuffer(params);
  return new Blob([bytes.buffer as ArrayBuffer], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
}

/**
 * Xuất Excel Danh sách lớp (.xlsx) chuẩn A4 ngang với đầy đủ 11 cột:
 * STT | Họ và tên bé | Ngày sinh | Giới tính | Tên ở nhà | Họ tên bố | SĐT bố | Họ tên mẹ | SĐT mẹ | Địa chỉ nhà | Lưu ý
 */
export async function buildRosterXlsxBuffer(params: {
  students: Student[];
  profile: ClassProfile;
  schoolYearName: string;
  filterLabel?: string;
}): Promise<Uint8Array> {
  const ExcelJS = await loadExcelJs();
  const { students, profile, schoolYearName, filterLabel } = params;
  const activeStudents = students.filter((s) => s.isActive);
  const maleCount = activeStudents.filter((s) => s.gender === "nam").length;
  const femaleCount = activeStudents.filter((s) => s.gender === "nu").length;

  const wb = new ExcelJS.Workbook();
  wb.creator = "MamNonStudio";
  wb.created = new Date();

  const ws = wb.addWorksheet(sanitizeSheetName(`DS_${profile.className || "Lop"}`), {
    pageSetup: {
      orientation: "landscape",
      paperSize: 9, // A4
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
    },
  });

  ws.getColumn(1).width = 5; // STT
  ws.getColumn(2).width = 24; // Họ và tên bé
  ws.getColumn(3).width = 13; // Ngày sinh
  ws.getColumn(4).width = 10; // Giới tính
  ws.getColumn(5).width = 14; // Tên ở nhà
  ws.getColumn(6).width = 22; // Họ tên bố
  ws.getColumn(7).width = 14; // SĐT bố
  ws.getColumn(8).width = 22; // Họ tên mẹ
  ws.getColumn(9).width = 14; // SĐT mẹ
  ws.getColumn(10).width = 28; // Địa chỉ nhà
  ws.getColumn(11).width = 22; // Lưu ý

  // Title block
  ws.mergeCells("A1:K1");
  ws.getCell("A1").value = (profile.schoolName || "TRƯỜNG MẦM NON").toUpperCase();
  ws.getCell("A1").font = { name: "Times New Roman", size: 11, bold: true };
  ws.getCell("A1").alignment = { horizontal: "left", vertical: "middle" };

  ws.mergeCells("A2:K2");
  ws.getCell("A2").value = filterLabel
    ? `DANH SÁCH TRẺ ${profile.className.toUpperCase()} — ${filterLabel.toUpperCase()}`
    : `DANH SÁCH TRẺ ${profile.className.toUpperCase()}`;
  ws.getCell("A2").font = { name: "Times New Roman", size: 14, bold: true };
  ws.getCell("A2").alignment = { horizontal: "center", vertical: "middle" };
  ws.getRow(2).height = 24;

  ws.mergeCells("A3:K3");
  ws.getCell("A3").value = `Năm học: ${schoolYearName}  •  Tổng sĩ số: ${activeStudents.length} trẻ (Nam: ${maleCount} | Nữ: ${femaleCount})`;
  ws.getCell("A3").font = { name: "Times New Roman", size: 11, italic: true };
  ws.getCell("A3").alignment = { horizontal: "center", vertical: "middle" };
  ws.getRow(3).height = 20;

  const thinBorder: Partial<ExcelJSType.Borders> = {
    top: { style: "thin" },
    left: { style: "thin" },
    bottom: { style: "thin" },
    right: { style: "thin" },
  };

  // Header row (row 5)
  const headers = [
    "STT",
    "Họ và tên bé",
    "Ngày sinh",
    "Giới tính",
    "Tên ở nhà",
    "Họ tên bố",
    "SĐT bố",
    "Họ tên mẹ",
    "SĐT mẹ",
    "Địa chỉ nhà",
    "Lưu ý",
  ];
  const headerRow = ws.getRow(5);
  headerRow.height = 24;
  headers.forEach((h, i) => {
    const cell = headerRow.getCell(i + 1);
    cell.value = h;
    cell.font = { name: "Times New Roman", size: 11, bold: true };
    cell.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF8FAFC" } };
    cell.border = thinBorder;
  });

  // Data rows
  activeStudents.forEach((st, idx) => {
    const row = ws.getRow(6 + idx);
    row.height = 21;
    const genderLabel = st.gender === "nam" ? "Nam" : st.gender === "nu" ? "Nữ" : "";
    const values = [
      idx + 1,
      st.fullName,
      st.birthDate ? formatShortVnDate(st.birthDate) : "",
      genderLabel,
      st.nickname || "",
      st.fatherName || "",
      st.fatherPhone || "",
      st.motherName || "",
      st.motherPhone || "",
      st.address || "",
      st.notes || "",
    ];
    values.forEach((val, i) => {
      const cell = row.getCell(i + 1);
      cell.value = val;
      cell.font = { name: "Times New Roman", size: 11 };
      cell.alignment = {
        horizontal: i === 0 || i === 2 || i === 3 || i === 6 || i === 8 ? "center" : "left",
        vertical: "middle",
        wrapText: i === 9 || i === 10,
      };
      cell.border = thinBorder;
    });
  });

  // Signature block
  const sigRowIdx = 6 + activeStudents.length + 2;
  ws.mergeCells(`I${sigRowIdx}:K${sigRowIdx}`);
  ws.getCell(`I${sigRowIdx}`).value = "Giáo viên chủ nhiệm";
  ws.getCell(`I${sigRowIdx}`).font = { name: "Times New Roman", size: 11, bold: true };
  ws.getCell(`I${sigRowIdx}`).alignment = { horizontal: "center", vertical: "middle" };

  ws.mergeCells(`I${sigRowIdx + 3}:K${sigRowIdx + 3}`);
  ws.getCell(`I${sigRowIdx + 3}`).value = profile.teacherName || "";
  ws.getCell(`I${sigRowIdx + 3}`).font = { name: "Times New Roman", size: 11, bold: true };
  ws.getCell(`I${sigRowIdx + 3}`).alignment = { horizontal: "center", vertical: "middle" };

  const buf = await wb.xlsx.writeBuffer();
  return new Uint8Array(buf);
}

export async function buildRosterXlsxBlob(params: {
  students: Student[];
  profile: ClassProfile;
  schoolYearName: string;
  filterLabel?: string;
}): Promise<Blob> {
  const bytes = await buildRosterXlsxBuffer(params);
  return new Blob([bytes.buffer as ArrayBuffer], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
}

// === Excel Import / Auto-Detection ===

export interface ParsedStudentSeed {
  fullName: string;
  birthDate?: string;
  gender?: StudentGender;
}

export interface ParsedHealthMeasurementSeed {
  fullName: string;
  weightKg: number | null;
  heightCm: number | null;
  weightStatus: WeightStatus;
  heightStatus: HeightStatus;
  bmiStatus: BmiStatus;
}

export interface ParsedHealthCheckImport {
  kind: "health_check";
  sheetName: string;
  roundMeta: {
    roundNumber: number;
    title: string;
    checkDate: string;
    authorityName: string;
    campusName: string;
    locationName: string;
    principalName: string;
  };
  students: ParsedStudentSeed[];
  measurements: ParsedHealthMeasurementSeed[];
}

export interface ParsedMonthlyAttendanceImport {
  kind: "monthly_attendance";
  sheetName: string;
  yearMonth: string;
  students: ParsedStudentSeed[];
  excludedDates: string[];
  entries: Array<{
    fullName: string;
    dateIso: string;
    status: AttendanceStatus;
  }>;
}

export type ParsedClassroomExcel = ParsedHealthCheckImport | ParsedMonthlyAttendanceImport;

function cellToPrimitive(val: unknown): string | number | Date | null {
  if (val === null || val === undefined) return null;
  if (typeof val === "string" || typeof val === "number" || val instanceof Date) return val;
  if (typeof val === "object") {
    const obj = val as Record<string, unknown>;
    if ("result" in obj && obj.result !== undefined) {
      return cellToPrimitive(obj.result);
    }
    if (Array.isArray(obj.richText)) {
      return (obj.richText as Array<{ text?: string }>).map((p) => p.text ?? "").join("");
    }
    if (typeof obj.text === "string") return obj.text;
  }
  return null;
}

function cellToText(val: unknown): string {
  const p = cellToPrimitive(val);
  if (p === null) return "";
  if (p instanceof Date) {
    const dd = String(p.getUTCDate()).padStart(2, "0");
    const mm = String(p.getUTCMonth() + 1).padStart(2, "0");
    return `${dd}/${mm}/${p.getUTCFullYear()}`;
  }
  return String(p).trim();
}

function cellToNumber(val: unknown): number | null {
  const p = cellToPrimitive(val);
  if (p === null || p instanceof Date) return null;
  if (typeof p === "number") return Number.isFinite(p) ? p : null;
  const cleaned = String(p).trim().replace(",", ".");
  if (!cleaned) return null;
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : null;
}

function parseVnDateToIso(val: unknown): string {
  const p = cellToPrimitive(val);
  if (p instanceof Date && !Number.isNaN(p.getTime())) {
    const y = p.getUTCFullYear();
    const m = String(p.getUTCMonth() + 1).padStart(2, "0");
    const d = String(p.getUTCDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }
  const str = cellToText(val);
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) return str;
  const match = str.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (match) {
    const [, d, m, y] = match;
    return `${y}-${m.padStart(2, "0")}-${d.padStart(2, "0")}`;
  }
  return "";
}

function parseGender(raw: string): StudentGender {
  const norm = raw.trim().toLowerCase();
  if (norm === "nam" || norm === "male" || norm === "m") return "nam";
  if (norm === "nữ" || norm === "nu" || norm === "female" || norm === "f") return "nu";
  return "khac";
}

function isMarkedX(val: unknown): boolean {
  const s = cellToText(val).toLowerCase();
  return s === "x" || s === "✓" || s === "v" || s === "1";
}

export async function parseClassroomExcelBuffer(
  data: ArrayBuffer | Uint8Array,
): Promise<ParsedClassroomExcel> {
  const ExcelJS = await loadExcelJs();
  const wb = new ExcelJS.Workbook();
  const input = data instanceof Uint8Array ? data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength) : data;
  await wb.xlsx.load(input as ArrayBuffer);

  const ws = wb.worksheets[0];
  if (!ws) {
    throw new Error("File Excel không có trang tính (sheet) nào.");
  }

  // Scan top 15 rows to classify workbook type
  let topText = "";
  let healthHeaderRow = -1;
  let attendanceDayHeaderRow = -1;

  const scanLimit = Math.min(ws.rowCount, 18);
  for (let r = 1; r <= scanLimit; r++) {
    const row = ws.getRow(r);
    const rowTexts: string[] = [];
    let daySeqHits = 0;
    for (let c = 1; c <= Math.min(ws.columnCount, 36); c++) {
      const t = cellToText(row.getCell(c).value);
      if (t) rowTexts.push(t);
      const n = cellToNumber(row.getCell(c).value);
      if (c >= 3 && c <= 33 && n === c - 2) daySeqHits += 1;
    }
    const joined = rowTexts.join(" ").toLowerCase();
    topText += " " + joined;
    if (joined.includes("sddtnc") || joined.includes("sddttc") || (joined.includes("bình thường") && joined.includes("béo phì"))) {
      healthHeaderRow = r;
    }
    if (daySeqHits >= 20) {
      attendanceDayHeaderRow = r;
    }
  }

  if (healthHeaderRow > 0 || topText.includes("cân đo") || topText.includes("cân nặng")) {
    return parseHealthCheckWorksheet(ws, healthHeaderRow > 0 ? healthHeaderRow : 10);
  }

  if (attendanceDayHeaderRow > 0 || topText.includes("công ăn") || topText.includes("điểm danh")) {
    return parseMonthlyAttendanceWorksheet(ws, attendanceDayHeaderRow > 0 ? attendanceDayHeaderRow : 3);
  }

  throw new Error(
    "Không nhận diện được mẫu file Excel. Hỗ trợ 2 mẫu: Bảng điểm danh/công ăn tháng (.xlsx) và Bảng kết quả cân đo sức khỏe (.xlsx).",
  );
}

function detectHealthColumns(ws: ExcelJSType.Worksheet, lastHeaderRow: number) {
  const maxCol = Math.min(Math.max(ws.columnCount, 13), 20);
  const startHdr = Math.max(1, lastHeaderRow - 2);

  let birthDate = 0;
  let gender = 0;
  let weight = 0;
  let weightNormal = 0;
  let weightUnder = 0;
  let height = 0;
  let heightNormal = 0;
  let heightStunted = 0;
  let overweight = 0;
  let obese = 0;
  let hasAgeCol = false;

  for (let c = 1; c <= maxCol; c++) {
    const leaf = cellToText(ws.getRow(lastHeaderRow).getCell(c).value).toLowerCase();
    const stacked: string[] = [];
    for (let r = startHdr; r <= lastHeaderRow; r++) {
      const t = cellToText(ws.getRow(r).getCell(c).value).toLowerCase();
      if (t) stacked.push(t);
    }
    const combined = stacked.join(" ");

    if (!birthDate && combined.includes("ngày sinh")) {
      birthDate = c;
    } else if (combined.includes("tháng tuổi") || combined.includes("số tháng")) {
      hasAgeCol = true;
    } else if (!gender && combined.includes("giới tính")) {
      gender = c;
    } else if (!weight && (leaf.includes("nặng") || leaf.includes("kg"))) {
      weight = c;
    } else if (!weightUnder && (leaf.includes("sddtnc") || leaf.includes("nhẹ cân"))) {
      weightUnder = c;
    } else if (!height && (leaf.includes("cao") || leaf.includes("cm"))) {
      height = c;
    } else if (!heightStunted && (leaf.includes("sddttc") || leaf.includes("thấp còi"))) {
      heightStunted = c;
    } else if (!overweight && leaf.includes("thừa cân") && !leaf.includes("béo phì")) {
      overweight = c;
    } else if (!obese && leaf.includes("béo phì") && !leaf.includes("thừa cân")) {
      obese = c;
    } else if (leaf.includes("bình thường")) {
      if (!weightNormal && (!height || c < height)) {
        weightNormal = c;
      } else if (!heightNormal) {
        heightNormal = c;
      }
    }
  }

  const offset = hasAgeCol ? 1 : 0;
  return {
    birthDate: birthDate || 3,
    gender: gender || 4 + offset,
    weight: weight || 5 + offset,
    weightNormal: weightNormal || (weight ? weight + 1 : 6 + offset),
    weightUnder: weightUnder || (weight ? weight + 2 : 7 + offset),
    height: height || (weight ? weight + 3 : 8 + offset),
    heightNormal: heightNormal || (height ? height + 1 : 9 + offset),
    heightStunted: heightStunted || (height ? height + 2 : 10 + offset),
    overweight: overweight || (height ? height + 3 : 11 + offset),
    obese: obese || (height ? height + 4 : 12 + offset),
  };
}

function parseHealthCheckWorksheet(
  ws: ExcelJSType.Worksheet,
  lastHeaderRow: number,
): ParsedHealthCheckImport {
  let authorityName = "";
  let title = "";
  let campusName = "";
  let locationName = "";
  let principalName = "";
  let checkDate = new Date().toISOString().slice(0, 10);
  let roundNumber = 1;

  const cols = detectHealthColumns(ws, lastHeaderRow);

  const sheetRoundMatch = ws.name.match(/lần\s*(\d+)/i);
  if (sheetRoundMatch) roundNumber = Number(sheetRoundMatch[1]) || 1;

  for (let r = 1; r < lastHeaderRow; r++) {
    const text = cellToText(ws.getRow(r).getCell(1).value);
    if (!text) continue;
    const upper = text.toUpperCase();
    if (upper.startsWith("UBND")) {
      authorityName = text;
    } else if (upper.includes("CÂN ĐO") || upper.includes("KẾT QUẢ")) {
      title = text;
      const m = text.match(/tháng\s*(\d{1,2})\s*[/\-]\s*(\d{4})/i);
      if (m) {
        checkDate = `${m[2]}-${m[1].padStart(2, "0")}-20`;
      }
    } else if (text.toLowerCase().includes("điểm trường")) {
      const cm = text.match(/(Điểm trường[^-–\n]*)/i);
      if (cm) campusName = cm[1].trim();
    }
  }

  const students: ParsedStudentSeed[] = [];
  const measurements: ParsedHealthMeasurementSeed[] = [];

  let emptyStreak = 0;
  let lastDataRow = lastHeaderRow;

  for (let r = lastHeaderRow + 1; r <= ws.rowCount; r++) {
    const row = ws.getRow(r);
    const stt = cellToNumber(row.getCell(1).value);
    const fullName = cellToText(row.getCell(2).value);

    // Stop when hitting summary or signature block
    const lowerName = fullName.toLowerCase();
    if (
      lowerName.startsWith("tổng") ||
      lowerName.startsWith("tỷ lệ") ||
      cellToText(row.getCell(1).value).toLowerCase().startsWith("tổng") ||
      cellToText(row.getCell(1).value).toLowerCase().includes("hiệu trưởng")
    ) {
      break;
    }

    if (!fullName || stt === null) {
      emptyStreak += 1;
      if (emptyStreak >= 3 && students.length > 0) break;
      continue;
    }

    emptyStreak = 0;
    lastDataRow = r;

    const birthDate = parseVnDateToIso(row.getCell(cols.birthDate).value);
    const gender = parseGender(cellToText(row.getCell(cols.gender).value));
    const weightKg = cellToNumber(row.getCell(cols.weight).value);
    const wNormal = isMarkedX(row.getCell(cols.weightNormal).value);
    const wUnder = isMarkedX(row.getCell(cols.weightUnder).value);
    const heightCm = cellToNumber(row.getCell(cols.height).value);
    const hNormal = isMarkedX(row.getCell(cols.heightNormal).value);
    const hStunted = isMarkedX(row.getCell(cols.heightStunted).value);
    const bmiOver = isMarkedX(row.getCell(cols.overweight).value);
    const bmiObese = isMarkedX(row.getCell(cols.obese).value);

    let bmiStatus: BmiStatus = "none";
    if (bmiObese) {
      bmiStatus = "obese";
    } else if (bmiOver) {
      bmiStatus = "overweight";
    } else if (weightKg && heightCm) {
      const autoBmi = classifyChildGrowthWho({
        gender,
        birthDate,
        checkDate,
        weightKg,
        heightCm,
      }).bmiStatus;
      // Tôn trọng Sheet 1 nếu file không đánh dấu Thừa cân / Béo phì
      bmiStatus =
        autoBmi === "overweight" || autoBmi === "obese" ? "normal" : autoBmi;
    }
    const weightStatus: WeightStatus = wUnder
      ? "underweight"
      : wNormal
        ? "normal"
        : bmiStatus !== "normal"
          ? "none"
          : "normal";
    const heightStatus: HeightStatus = hStunted ? "stunted" : hNormal ? "normal" : "none";

    students.push({ fullName, birthDate, gender });
    measurements.push({
      fullName,
      weightKg,
      heightCm,
      weightStatus,
      heightStatus,
      bmiStatus,
    });
  }

  // Scan footer rows after lastDataRow for exact checkDate, locationName, principalName
  const footerLimit = Math.min(ws.rowCount, lastDataRow + 15);
  const footerMaxCol = Math.min(Math.max(13, ws.columnCount), 20);
  let foundPrincipalRow = -1;
  for (let r = lastDataRow + 1; r <= footerLimit; r++) {
    const row = ws.getRow(r);
    for (let c = 1; c <= footerMaxCol; c++) {
      const t = cellToText(row.getCell(c).value);
      if (!t) continue;
      const dateMatch = t.match(/^(.*?)[,\s]+ngày\s*(\d{1,2})\s*tháng\s*(\d{1,2})\s*năm\s*(\d{4})/i);
      if (dateMatch) {
        const loc = dateMatch[1].trim();
        if (loc && loc.toLowerCase() !== "ngày") locationName = loc;
        checkDate = `${dateMatch[4]}-${dateMatch[3].padStart(2, "0")}-${dateMatch[2].padStart(2, "0")}`;
      }
      if (t.toLowerCase() === "hiệu trưởng") {
        foundPrincipalRow = r;
      }
    }
    if (foundPrincipalRow > 0 && r > foundPrincipalRow) {
      const pName = cellToText(row.getCell(1).value);
      if (pName && !pName.toLowerCase().includes("hiệu trưởng")) {
        principalName = pName;
        foundPrincipalRow = -1;
      }
    }
  }

  return {
    kind: "health_check",
    sheetName: ws.name,
    roundMeta: {
      roundNumber,
      title: title || `KẾT QUẢ CÂN ĐO SỨC KHỎE LẦN ${roundNumber}`,
      checkDate,
      authorityName,
      campusName,
      locationName,
      principalName,
    },
    students,
    measurements,
  };
}

function parseMonthlyAttendanceWorksheet(
  ws: ExcelJSType.Worksheet,
  dayHeaderRow: number,
): ParsedMonthlyAttendanceImport {
  // Detect yearMonth from title rows or sheet name
  let year = new Date().getFullYear();
  let month = new Date().getMonth() + 1;
  let foundYearMonth = false;

  for (let r = 1; r < dayHeaderRow; r++) {
    const t = cellToText(ws.getRow(r).getCell(1).value);
    const m = t.match(/(?:T|tháng\s*)(\d{1,2})\s*[/\-]\s*(\d{4})/i);
    if (m) {
      month = Number(m[1]);
      year = Number(m[2]);
      foundYearMonth = true;
      break;
    }
  }
  if (!foundYearMonth) {
    const sm = ws.name.match(/T?(\d{1,2})(?:[/-](\d{4}))?/i);
    if (sm) {
      month = Number(sm[1]) || month;
      if (sm[2]) year = Number(sm[2]);
    }
  }

  const yearMonth = `${year}-${String(month).padStart(2, "0")}`;
  const daysInMonth = getDaysInYearMonth(year, month);

  // Map dayNumber -> column index from dayHeaderRow
  const dayColMap = new Map<number, number>();
  const headerRow = ws.getRow(dayHeaderRow);
  for (let c = 3; c <= Math.min(ws.columnCount, 35); c++) {
    const num = cellToNumber(headerRow.getCell(c).value);
    if (num !== null && Number.isInteger(num) && num >= 1 && num <= daysInMonth) {
      dayColMap.set(num, c);
    }
  }

  const students: ParsedStudentSeed[] = [];
  const entries: Array<{ fullName: string; dateIso: string; status: AttendanceStatus }> = [];
  const dayHasAnyValue = new Set<number>();

  let emptyStreak = 0;
  for (let r = dayHeaderRow + 1; r <= ws.rowCount; r++) {
    const row = ws.getRow(r);
    const stt = cellToNumber(row.getCell(1).value);
    const fullName = cellToText(row.getCell(2).value);

    if (fullName.toLowerCase() === "tổng" || fullName.toLowerCase().startsWith("tổng ")) {
      break;
    }
    if (!fullName || stt === null) {
      emptyStreak += 1;
      if (emptyStreak >= 3 && students.length > 0) break;
      continue;
    }

    emptyStreak = 0;
    students.push({ fullName });

    for (const [dayNum, colIdx] of dayColMap.entries()) {
      const val = cellToNumber(row.getCell(colIdx).value);
      if (val === 1 || val === 0) {
        dayHasAnyValue.add(dayNum);
        const dateIso = `${yearMonth}-${String(dayNum).padStart(2, "0")}`;
        entries.push({
          fullName,
          dateIso,
          status: val === 1 ? "present" : "absent_excused",
        });
      }
    }
  }

  // Detect weekday excluded dates (Mon–Fri with zero values across all students)
  const excludedDates: string[] = [];
  if (students.length > 0 && dayHasAnyValue.size > 0) {
    for (let d = 1; d <= daysInMonth; d++) {
      const dow = new Date(Date.UTC(year, month - 1, d)).getUTCDay();
      const isWeekend = dow === 0 || dow === 6;
      if (!isWeekend && !dayHasAnyValue.has(d)) {
        excludedDates.push(`${yearMonth}-${String(d).padStart(2, "0")}`);
      }
    }
  }

  return {
    kind: "monthly_attendance",
    sheetName: ws.name,
    yearMonth,
    students,
    excludedDates,
    entries,
  };
}
