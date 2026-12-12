import React, { useMemo, useRef, useState } from "react";
import {
  CalendarOff,
  CheckCheck,
  FileSpreadsheet,
  Loader2,
  Upload,
} from "lucide-react";
import {
  buildMonthlyAttendanceXlsxBlob,
  buildMonthlyMealMatrix,
  parseClassroomExcelBuffer,
  sanitizeVietnameseFileName,
  type AttendanceRecord,
  type AttendanceStatus,
  type ClassProfile,
  type MonthlyMealCalendar,
  type ParsedClassroomExcel,
  type SchoolYear,
  type Student,
} from "@mamnonstudio/shared";
import { downloadBlob } from "../lib/download";

interface MonthlyMealPanelProps {
  profile: ClassProfile;
  schoolYear: SchoolYear | null;
  students: Student[];
  attendanceRecords: AttendanceRecord[];
  monthlyMealCalendars: MonthlyMealCalendar[];
  initialYearMonth?: string;
  onToggleCell: (studentId: string, dateIso: string, nextStatus: AttendanceStatus) => Promise<void>;
  onMarkWholeDayPresent: (dateIso: string, studentIds: string[]) => Promise<void>;
  onSaveExcludedDates: (yearMonth: string, excludedDates: string[]) => Promise<void>;
  onImportExcel: (parsed: ParsedClassroomExcel) => Promise<void>;
}

export const MonthlyMealPanel: React.FC<MonthlyMealPanelProps> = ({
  profile,
  schoolYear,
  students,
  attendanceRecords,
  monthlyMealCalendars,
  initialYearMonth,
  onToggleCell,
  onMarkWholeDayPresent,
  onSaveExcludedDates,
  onImportExcel,
}) => {
  const defaultYearMonth = useMemo(() => {
    if (initialYearMonth) return initialYearMonth;
    const latestCal = monthlyMealCalendars[0]?.yearMonth;
    if (latestCal) return latestCal;
    const latestAtt = attendanceRecords[0]?.attendanceDate?.slice(0, 7);
    if (latestAtt) return latestAtt;
    return new Date().toISOString().slice(0, 7);
  }, [initialYearMonth, monthlyMealCalendars, attendanceRecords]);

  const [yearMonth, setYearMonth] = useState<string>(defaultYearMonth);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const [importing, setImporting] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const calendarForMonth = useMemo(
    () => monthlyMealCalendars.find((c) => c.yearMonth === yearMonth) ?? null,
    [monthlyMealCalendars, yearMonth],
  );

  const excludedDates = useMemo(
    () => calendarForMonth?.excludedDates ?? [],
    [calendarForMonth],
  );

  const matrix = useMemo(
    () =>
      buildMonthlyMealMatrix({
        yearMonth,
        students,
        attendanceRecords,
        excludedDates,
      }),
    [yearMonth, students, attendanceRecords, excludedDates],
  );

  const recordedDaysCount = useMemo(
    () =>
      matrix.days.filter((day, idx) => {
        if (!day.isMealDay) return false;
        return matrix.rows.some((r) => r.dayValues[idx] !== null);
      }).length,
    [matrix],
  );

  const avgDailyMeals = useMemo(() => {
    if (recordedDaysCount === 0) return 0;
    return Number((matrix.grandTotalMeals / recordedDaysCount).toFixed(1));
  }, [matrix.grandTotalMeals, recordedDaysCount]);

  const handleToggleExcludedDay = async (dateIso: string) => {
    setBusyKey(`day-${dateIso}`);
    try {
      const exists = excludedDates.includes(dateIso);
      const next = exists
        ? excludedDates.filter((d) => d !== dateIso)
        : [...excludedDates, dateIso].sort();
      await onSaveExcludedDates(yearMonth, next);
    } finally {
      setBusyKey(null);
    }
  };

  const handleCellClick = async (
    studentId: string,
    dateIso: string,
    currentVal: 1 | 0 | null,
  ) => {
    const key = `${studentId}|${dateIso}`;
    setBusyKey(key);
    try {
      // Blank -> 1 (present), 1 -> 0 (absent_excused), 0 -> 1 (present)
      const nextStatus: AttendanceStatus = currentVal === 1 ? "absent_excused" : "present";
      await onToggleCell(studentId, dateIso, nextStatus);
    } finally {
      setBusyKey(null);
    }
  };

  const handleQuickFillDay = async (dateIso: string) => {
    const activeIds = matrix.rows.map((r) => r.student.id);
    if (activeIds.length === 0) return;
    setBusyKey(`fill-${dateIso}`);
    try {
      await onMarkWholeDayPresent(dateIso, activeIds);
    } finally {
      setBusyKey(null);
    }
  };

  const handleExportXlsx = async () => {
    setExporting(true);
    try {
      const blob = await buildMonthlyAttendanceXlsxBlob({
        matrix,
        profile,
        schoolYearName: schoolYear?.name || `${matrix.year}-${matrix.year + 1}`,
      });
      const fileName = `${sanitizeVietnameseFileName(profile.className)}_CongAn_T${String(
        matrix.month,
      ).padStart(2, "0")}-${matrix.year}.xlsx`;
      downloadBlob(blob, fileName);
    } finally {
      setExporting(false);
    }
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setImporting(true);
    setImportError(null);
    try {
      const buf = await file.arrayBuffer();
      const parsed = await parseClassroomExcelBuffer(buf);
      await onImportExcel(parsed);
      if (parsed.kind === "monthly_attendance") {
        setYearMonth(parsed.yearMonth);
      }
    } catch (err) {
      setImportError(err instanceof Error ? err.message : "Không đọc được file Excel.");
    } finally {
      setImporting(false);
    }
  };

  return (
    <div className="space-y-4">
      <input
        ref={fileInputRef}
        type="file"
        accept=".xlsx"
        onChange={(e) => void handleImportFile(e)}
        className="hidden"
      />

      {/* Toolbar */}
      <div className="bg-white rounded-2xl border border-slate-200/90 p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-3">
          <label className="font-semibold text-slate-600 flex items-center gap-2">
            Tháng chấm công ăn:
            <input
              type="month"
              value={yearMonth}
              onChange={(e) => setYearMonth(e.target.value)}
              className="px-3 py-1.5 rounded-xl border border-slate-200 font-semibold text-slate-800"
            />
          </label>
          <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 font-semibold">
            Quy ước: Có mặt = 1 công ăn • Vắng = 0 (tô xanh lá)
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={importing}
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 hover:bg-slate-50 font-semibold text-slate-700 cursor-pointer"
          >
            {importing ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />}
            {importing ? "Đang nhập..." : "Nhập Excel (.xlsx)"}
          </button>
          <button
            type="button"
            disabled={exporting || matrix.rows.length === 0}
            onClick={() => void handleExportXlsx()}
            className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-semibold shadow-xs cursor-pointer"
          >
            {exporting ? (
              <Loader2 size={14} className="animate-spin" />
            ) : (
              <FileSpreadsheet size={14} />
            )}
            Xuất Excel Công ăn (.xlsx)
          </button>
        </div>
      </div>

      {importError && (
        <div className="bg-rose-50 border border-rose-200 text-rose-700 rounded-xl px-4 py-2.5 text-xs font-medium">
          {importError}
        </div>
      )}

      {/* 4 KPI cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
        <div className="bg-white rounded-2xl border border-slate-200/80 p-3.5">
          <div className="text-slate-500">Ngày ăn chuẩn T{matrix.month}/{matrix.year}</div>
          <div className="text-2xl font-bold text-slate-900 mt-0.5">
            {matrix.standardMealDays} <span className="text-xs font-medium text-slate-500">ngày</span>
          </div>
          {excludedDates.length > 0 && (
            <div className="text-[11px] text-amber-700 mt-0.5">
              Đã trừ {excludedDates.length} ngày nghỉ lễ/không ăn
            </div>
          )}
        </div>
        <div className="bg-emerald-50/70 rounded-2xl border border-emerald-200 p-3.5">
          <div className="text-emerald-700 font-semibold">Tổng công ăn cả lớp</div>
          <div className="text-2xl font-bold text-emerald-700 mt-0.5">
            {matrix.grandTotalMeals}
          </div>
          <div className="text-[11px] text-emerald-600 mt-0.5">
            Đã chấm {recordedDaysCount}/{matrix.standardMealDays} ngày
          </div>
        </div>
        <div className="bg-amber-50/70 rounded-2xl border border-amber-200 p-3.5">
          <div className="text-amber-700 font-semibold">Tổng công ăn thừa</div>
          <div className="text-2xl font-bold text-amber-700 mt-0.5">
            {matrix.grandTotalExcess}
          </div>
          <div className="text-[11px] text-amber-600 mt-0.5">
            Công thức: Ngày ăn chuẩn − Tổng công ăn
          </div>
        </div>
        <div className="bg-sky-50/70 rounded-2xl border border-sky-200 p-3.5">
          <div className="text-sky-700 font-semibold">Báo ăn TB / ngày</div>
          <div className="text-2xl font-bold text-sky-700 mt-0.5">{avgDailyMeals}</div>
          <div className="text-[11px] text-sky-600 mt-0.5">
            Sĩ số lớp: {matrix.rows.length} trẻ
          </div>
        </div>
      </div>

      {/* Hint bar */}
      <div className="text-[11px] text-slate-500 flex flex-wrap items-center justify-between gap-2 px-1">
        <span>
          <strong>Mẹo thao tác nhanh:</strong> Bấm vào từng ô ngày để đổi{" "}
          <strong className="text-slate-800">1</strong> (ăn) ↔{" "}
          <strong className="text-lime-700">0</strong> (nghỉ). Bấm vào{" "}
          <CalendarOff size={12} className="inline mx-0.5 text-amber-600" /> ở tiêu đề cột để trừ
          ngày nghỉ lễ/không ăn, hoặc <CheckCheck size={12} className="inline mx-0.5 text-emerald-600" />{" "}
          để chấm nhanh cả lớp = 1 cho ngày đó.
        </span>
      </div>

      {/* Matrix Table */}
      <div className="bg-white rounded-2xl border border-slate-200/90 overflow-x-auto">
        <table className="w-full text-[11px] border-collapse">
          <thead>
            <tr className="bg-slate-50 text-slate-600 border-b border-slate-200">
              <th
                rowSpan={2}
                className="sticky left-0 z-20 bg-slate-50 px-2 py-2 border-r border-slate-200 text-center w-9"
              >
                STT
              </th>
              <th
                rowSpan={2}
                className="sticky left-9 z-20 bg-slate-50 px-3 py-2 border-r border-slate-200 text-left min-w-[165px]"
              >
                Họ và tên trẻ
              </th>
              {matrix.days.map((day) => (
                <th
                  key={day.dateIso}
                  className={`px-1 py-1 border-r border-slate-200 text-center min-w-[34px] ${
                    day.isWeekend
                      ? "bg-slate-100 text-slate-400"
                      : day.isExcluded
                        ? "bg-amber-100/80 text-amber-800"
                        : "text-slate-600"
                  }`}
                >
                  <div>{day.weekdayShort}</div>
                </th>
              ))}
              <th
                rowSpan={2}
                className="px-2 py-2 border-l border-slate-200 text-center bg-emerald-50/70 text-emerald-800 min-w-[66px]"
              >
                Tổng
                <br />
                công ăn
              </th>
              <th
                rowSpan={2}
                className="px-2 py-2 border-l border-slate-200 text-center bg-amber-50/70 text-amber-800 min-w-[66px]"
              >
                Công ăn
                <br />
                thừa
              </th>
            </tr>
            <tr className="bg-slate-50 text-slate-700 border-b border-slate-200">
              {matrix.days.map((day) => {
                const isDayBusy =
                  busyKey === `day-${day.dateIso}` || busyKey === `fill-${day.dateIso}`;
                return (
                  <th
                    key={day.dateIso}
                    className={`px-0.5 py-1 border-r border-slate-200 text-center ${
                      day.isWeekend
                        ? "bg-slate-100 text-slate-400"
                        : day.isExcluded
                          ? "bg-amber-100/80 text-amber-800"
                          : ""
                    }`}
                  >
                    <div className="font-bold">{day.dayNum}</div>
                    {!day.isWeekend && (
                      <div className="flex items-center justify-center gap-0.5 mt-0.5">
                        <button
                          type="button"
                          disabled={isDayBusy}
                          title={
                            day.isExcluded
                              ? "Bỏ đánh dấu nghỉ lễ (tính lại là ngày ăn)"
                              : "Đánh dấu ngày nghỉ lễ / không ăn"
                          }
                          onClick={() => void handleToggleExcludedDay(day.dateIso)}
                          className={`p-0.5 rounded transition cursor-pointer ${
                            day.isExcluded
                              ? "bg-amber-500 text-white"
                              : "text-slate-400 hover:text-amber-600 hover:bg-amber-50"
                          }`}
                        >
                          <CalendarOff size={10} />
                        </button>
                        {!day.isExcluded && (
                          <button
                            type="button"
                            disabled={isDayBusy}
                            title={`Chấm cả lớp = 1 cho ngày ${day.dayNum}/${matrix.month}`}
                            onClick={() => void handleQuickFillDay(day.dateIso)}
                            className="p-0.5 rounded text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 transition cursor-pointer"
                          >
                            <CheckCheck size={10} />
                          </button>
                        )}
                      </div>
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-100">
            {matrix.rows.map((stRow, idx) => (
              <tr key={stRow.student.id} className="hover:bg-slate-50/70">
                <td className="sticky left-0 z-10 bg-white px-2 py-1.5 border-r border-slate-200 text-center text-slate-500 font-semibold">
                  {idx + 1}
                </td>
                <td className="sticky left-9 z-10 bg-white px-3 py-1.5 border-r border-slate-200 font-semibold text-slate-800 whitespace-nowrap">
                  {stRow.student.fullName}
                </td>
                {matrix.days.map((day, dIdx) => {
                  const val = stRow.dayValues[dIdx];
                  const cellKey = `${stRow.student.id}|${day.dateIso}`;
                  const isBusy = busyKey === cellKey;

                  if (!day.isMealDay) {
                    return (
                      <td
                        key={day.dateIso}
                        className={`border-r border-slate-100 text-center ${
                          day.isExcluded ? "bg-amber-50/60" : "bg-slate-100/70"
                        }`}
                      />
                    );
                  }

                  return (
                    <td key={day.dateIso} className="border-r border-slate-100 p-0 text-center">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleCellClick(stRow.student.id, day.dateIso, val)}
                        title={`${stRow.student.fullName} — ${day.dayNum}/${matrix.month}: ${
                          val === 1 ? "Có ăn (1)" : val === 0 ? "Nghỉ (0)" : "Chưa chấm (bấm để chấm 1)"
                        }`}
                        className={`w-full h-7 flex items-center justify-center font-semibold transition cursor-pointer ${
                          val === 0
                            ? "bg-lime-400/90 hover:bg-lime-400 text-slate-900"
                            : val === 1
                              ? "bg-white hover:bg-emerald-50 text-slate-800"
                              : "bg-white hover:bg-slate-100 text-slate-300"
                        }`}
                      >
                        {isBusy ? "·" : val === null ? "—" : val}
                      </button>
                    </td>
                  );
                })}
                <td className="px-2 py-1.5 border-l border-slate-200 text-center font-bold text-emerald-700 bg-emerald-50/40">
                  {stRow.totalMeals}
                </td>
                <td className="px-2 py-1.5 border-l border-slate-200 text-center font-bold text-amber-700 bg-amber-50/40">
                  {stRow.excessMeals}
                </td>
              </tr>
            ))}
          </tbody>

          <tfoot>
            <tr className="bg-slate-100/90 border-t-2 border-slate-300 font-bold text-slate-800">
              <td className="sticky left-0 z-10 bg-slate-100 px-2 py-2 border-r border-slate-200" />
              <td className="sticky left-9 z-10 bg-slate-100 px-3 py-2 border-r border-slate-200 text-left">
                Tổng (Báo ăn bếp)
              </td>
              {matrix.days.map((day, dIdx) => {
                const total = matrix.dailyTotals[dIdx];
                return (
                  <td
                    key={day.dateIso}
                    className={`px-1 py-2 border-r border-slate-200 text-center ${
                      !day.isMealDay ? "text-slate-300" : "text-slate-800"
                    }`}
                  >
                    {day.isMealDay ? total : ""}
                  </td>
                );
              })}
              <td className="px-2 py-2 border-l border-slate-200 text-center text-emerald-800 bg-emerald-100/70">
                {matrix.grandTotalMeals}
              </td>
              <td className="px-2 py-2 border-l border-slate-200 text-center text-amber-800 bg-amber-100/70">
                {matrix.grandTotalExcess}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  );
};
