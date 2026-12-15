import React, { useEffect, useMemo, useState } from "react";
import { Activity, Check, Copy, TrendingDown, TrendingUp, X } from "lucide-react";
import {
  bmiStatusLabelVi,
  buildBmiParentGuidance,
  calculateAgeMonths,
  calculateCompletedAgeMonths,
  classifyChildGrowthWho,
  formatShortVnDate,
  getWhoBmiThresholds,
  type BmiStatus,
  type HealthCheckRound,
  type HealthMeasurement,
  type Student,
} from "@mamnonstudio/shared";

interface StudentBmiDrawerProps {
  student: Student | null;
  currentRound: HealthCheckRound | null;
  allRounds: HealthCheckRound[];
  allMeasurements: HealthMeasurement[];
  currentDraftMeasurement?: {
    weightKg: number | null;
    heightCm: number | null;
    bmiStatus: BmiStatus;
    manualOverride: boolean;
    note: string;
  };
  onClose: () => void;
}

export function bmiBadgeClass(status: BmiStatus): string {
  switch (status) {
    case "severely_wasted":
      return "bg-rose-100 text-rose-800 border-rose-200";
    case "wasted":
      return "bg-orange-100 text-orange-800 border-orange-200";
    case "normal":
      return "bg-emerald-50 text-emerald-700 border-emerald-200";
    case "risk_overweight":
      return "bg-amber-50 text-amber-800 border-amber-200";
    case "overweight":
      return "bg-violet-100 text-violet-800 border-violet-200";
    case "obese":
      return "bg-pink-100 text-pink-800 border-pink-200";
    default:
      return "bg-slate-100 text-slate-500 border-slate-200";
  }
}

function bmiPointColor(status: BmiStatus): string {
  switch (status) {
    case "severely_wasted":
      return "#e11d48";
    case "wasted":
      return "#ea580c";
    case "normal":
      return "#059669";
    case "risk_overweight":
      return "#d97706";
    case "overweight":
      return "#7c3aed";
    case "obese":
      return "#db2777";
    default:
      return "#64748b";
  }
}

interface TimelinePoint {
  round: HealthCheckRound;
  ageMonths: number;
  completedAgeMonths: number | null;
  weightKg: number | null;
  heightCm: number | null;
  bmi: number | null;
  bmiZScore: number | null;
  bmiStatus: BmiStatus;
  normalMin: number | null;
  normalMax: number | null;
  isCurrent: boolean;
}

export const StudentBmiDrawer: React.FC<StudentBmiDrawerProps> = ({
  student,
  currentRound,
  allRounds,
  allMeasurements,
  currentDraftMeasurement,
  onClose,
}) => {
  const [guidanceText, setGuidanceText] = useState("");
  const [copied, setCopied] = useState(false);

  const timeline = useMemo<TimelinePoint[]>(() => {
    if (!student) return [];
    const sortedRounds = [...allRounds].sort((a, b) => {
      if (a.roundNumber !== b.roundNumber) return a.roundNumber - b.roundNumber;
      return a.checkDate.localeCompare(b.checkDate);
    });

    const measByRound = new Map<string, HealthMeasurement>();
    for (const m of allMeasurements) {
      if (m.studentId === student.id) {
        measByRound.set(m.roundId, m);
      }
    }

    const points: TimelinePoint[] = [];
    for (const round of sortedRounds) {
      const isCurrent = currentRound?.id === round.id;
      const stored = measByRound.get(round.id);
      const weightKg = isCurrent && currentDraftMeasurement
        ? currentDraftMeasurement.weightKg
        : (stored?.weightKg ?? null);
      const heightCm = isCurrent && currentDraftMeasurement
        ? currentDraftMeasurement.heightCm
        : (stored?.heightCm ?? null);
      const manualOverride = isCurrent && currentDraftMeasurement
        ? currentDraftMeasurement.manualOverride
        : Boolean(stored?.manualOverride);
      const storedStatus: BmiStatus = isCurrent && currentDraftMeasurement
        ? currentDraftMeasurement.bmiStatus
        : (stored?.bmiStatus ?? "none");

      if (!weightKg && !heightCm) continue;

      const who = classifyChildGrowthWho({
        gender: student.gender,
        birthDate: student.birthDate,
        checkDate: round.checkDate,
        weightKg,
        heightCm,
      });

      const exactAge = calculateAgeMonths(student.birthDate, round.checkDate) ?? 60;
      const completedAge = calculateCompletedAgeMonths(student.birthDate, round.checkDate);
      const effectiveStatus: BmiStatus = manualOverride
        ? storedStatus
        : who.bmi !== null
          ? who.bmiStatus
          : storedStatus;

      points.push({
        round,
        ageMonths: exactAge,
        completedAgeMonths: completedAge,
        weightKg,
        heightCm,
        bmi: who.bmi,
        bmiZScore: who.bmiZScore,
        bmiStatus: effectiveStatus,
        normalMin: who.bmiThresholds?.normalMin ?? null,
        normalMax: who.bmiThresholds?.normalMax ?? null,
        isCurrent,
      });
    }
    return points;
  }, [student, allRounds, allMeasurements, currentRound, currentDraftMeasurement]);

  const activePoint = useMemo(() => {
    if (timeline.length === 0) return null;
    return timeline.find((p) => p.isCurrent) ?? timeline[timeline.length - 1];
  }, [timeline]);

  const prevPoint = useMemo(() => {
    if (!activePoint) return null;
    const idx = timeline.findIndex((p) => p.round.id === activePoint.round.id);
    return idx > 0 ? timeline[idx - 1] : null;
  }, [timeline, activePoint]);

  const deltaBmi = useMemo(() => {
    if (activePoint?.bmi == null || prevPoint?.bmi == null) return null;
    return Number((activePoint.bmi - prevPoint.bmi).toFixed(2));
  }, [activePoint, prevPoint]);

  const activeThresholds = useMemo(() => {
    if (!student || !activePoint) return null;
    return getWhoBmiThresholds(student.gender, activePoint.ageMonths);
  }, [student, activePoint]);

  useEffect(() => {
    if (!student) return;
    setCopied(false);
    setGuidanceText(
      buildBmiParentGuidance({
        studentName: student.fullName,
        weightKg: activePoint?.weightKg ?? null,
        heightCm: activePoint?.heightCm ?? null,
        ageMonths: activePoint?.ageMonths ?? null,
        bmi: activePoint?.bmi ?? null,
        bmiZScore: activePoint?.bmiZScore ?? null,
        bmiStatus: activePoint?.bmiStatus ?? "none",
        bmiThresholds: activeThresholds,
        deltaBmi,
      }),
    );
  }, [student, activePoint, activeThresholds, deltaBmi]);

  // SVG chart geometry
  const chartModel = useMemo(() => {
    if (!student) return null;
    const bmiPoints = timeline.filter((p) => p.bmi !== null);
    if (bmiPoints.length === 0) return null;

    const ages = bmiPoints.map((p) => p.ageMonths);
    const minAgeRaw = Math.min(...ages);
    const maxAgeRaw = Math.max(...ages);
    const minAge = Math.max(24, Math.floor(Math.min(minAgeRaw - 3, maxAgeRaw - 6)));
    const maxAge = Math.min(78, Math.ceil(Math.max(maxAgeRaw + 3, minAge + 9)));

    const sampleAges: number[] = [];
    const steps = 16;
    for (let i = 0; i <= steps; i++) {
      sampleAges.push(minAge + ((maxAge - minAge) * i) / steps);
    }

    const curves = sampleAges.map((age) => ({
      age,
      t: getWhoBmiThresholds(student.gender, age),
    }));

    const allBmiVals = [
      ...bmiPoints.map((p) => p.bmi as number),
      ...curves.map((c) => c.t.sdNeg3),
      ...curves.map((c) => c.t.sdPos2),
    ];
    const minY = Math.max(10, Math.floor(Math.min(...allBmiVals) - 1));
    const maxY = Math.ceil(Math.max(...allBmiVals, 20) + 1);

    const W = 540;
    const H = 220;
    const padL = 42;
    const padR = 18;
    const padT = 16;
    const padB = 30;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;

    const xOf = (age: number) =>
      padL + ((age - minAge) / Math.max(1, maxAge - minAge)) * plotW;
    const yOf = (bmi: number) =>
      padT + ((maxY - bmi) / Math.max(1, maxY - minY)) * plotH;

    const linePath = (getter: (t: ReturnType<typeof getWhoBmiThresholds>) => number) =>
      curves
        .map((c, idx) => `${idx === 0 ? "M" : "L"}${xOf(c.age).toFixed(1)},${yOf(getter(c.t)).toFixed(1)}`)
        .join(" ");

    const bandPath = (
      upper: (t: ReturnType<typeof getWhoBmiThresholds>) => number,
      lower: (t: ReturnType<typeof getWhoBmiThresholds>) => number,
    ) => {
      const top = curves
        .map((c, idx) => `${idx === 0 ? "M" : "L"}${xOf(c.age).toFixed(1)},${yOf(upper(c.t)).toFixed(1)}`)
        .join(" ");
      const bot = [...curves]
        .reverse()
        .map((c) => `L${xOf(c.age).toFixed(1)},${yOf(lower(c.t)).toFixed(1)}`)
        .join(" ");
      return `${top} ${bot} Z`;
    };

    const yTicks: number[] = [];
    const tickStep = maxY - minY > 10 ? 2 : 1;
    for (let v = Math.ceil(minY); v <= Math.floor(maxY); v += tickStep) {
      yTicks.push(v);
    }

    const xTicks: number[] = [];
    const xStep = maxAge - minAge > 18 ? 6 : 3;
    for (let m = Math.ceil(minAge / xStep) * xStep; m <= maxAge; m += xStep) {
      xTicks.push(m);
    }

    return {
      W,
      H,
      padL,
      padR,
      padT,
      padB,
      minY,
      maxY,
      xOf,
      yOf,
      yTicks,
      xTicks,
      bmiPoints,
      normalBand: bandPath((t) => t.sdPos1, (t) => t.sdNeg2),
      riskBand: bandPath((t) => t.sdPos2, (t) => t.sdPos1),
      underBand: bandPath((t) => t.sdNeg2, () => minY),
      overBand: bandPath(() => maxY, (t) => t.sdPos2),
      lineNeg2: linePath((t) => t.sdNeg2),
      lineMed: linePath((t) => t.median),
      linePos1: linePath((t) => t.sdPos1),
      linePos2: linePath((t) => t.sdPos2),
      studentLine: bmiPoints
        .map(
          (p, idx) =>
            `${idx === 0 ? "M" : "L"}${xOf(p.ageMonths).toFixed(1)},${yOf(p.bmi as number).toFixed(1)}`,
        )
        .join(" "),
    };
  }, [student, timeline]);

  if (!student) return null;

  const handleCopyGuidance = async () => {
    try {
      await navigator.clipboard.writeText(guidanceText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback ignored if clipboard blocked
    }
  };

  const ageLabel =
    activePoint?.completedAgeMonths !== null && activePoint?.completedAgeMonths !== undefined
      ? `${activePoint.completedAgeMonths} tháng`
      : activePoint
        ? `${Math.floor(activePoint.ageMonths)} tháng (ước lượng)`
        : "—";

  const whoStandardLabel =
    activePoint && activePoint.ageMonths < 60
      ? "WHO 2006 (24–59 tháng)"
      : "WHO 2007 (60–78 tháng)";

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-900/40 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl bg-white h-full shadow-2xl border-l border-slate-200 flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 flex items-start justify-between gap-3 bg-slate-50/70">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center justify-center w-7 h-7 rounded-xl bg-orange-100 text-orange-600">
                <Activity size={16} />
              </span>
              <h3 className="text-base font-bold text-slate-900">
                Hồ sơ BMI: {student.fullName}
              </h3>
              {activePoint && activePoint.bmiStatus !== "none" && (
                <span
                  className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border ${bmiBadgeClass(
                    activePoint.bmiStatus,
                  )}`}
                >
                  {bmiStatusLabelVi(activePoint.bmiStatus)}
                </span>
              )}
            </div>
            <div className="text-xs text-slate-500 flex flex-wrap items-center gap-x-3 gap-y-0.5">
              <span>
                Giới tính:{" "}
                <strong className="text-slate-700">
                  {student.gender === "nam" ? "Nam" : student.gender === "nu" ? "Nữ" : "Chưa rõ"}
                </strong>
              </span>
              <span>
                Ngày sinh:{" "}
                <strong className="text-slate-700">
                  {formatShortVnDate(student.birthDate) || "Chưa nhập"}
                </strong>
              </span>
              <span>
                Tuổi cân đo: <strong className="text-slate-700">{ageLabel}</strong>
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 cursor-pointer"
            aria-label="Đóng hồ sơ BMI"
          >
            <X size={18} />
          </button>
        </div>

        {/* Scrollable body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5 text-xs">
          {/* Top 3 BMI Summary Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="rounded-2xl border border-slate-200 p-3.5 bg-white">
              <div className="text-slate-500">Chỉ số BMI hiện tại</div>
              <div className="mt-1 flex items-baseline gap-2">
                <span className="text-2xl font-bold text-slate-900">
                  {activePoint?.bmi !== null && activePoint?.bmi !== undefined
                    ? activePoint.bmi.toFixed(2)
                    : "—"}
                </span>
                {deltaBmi !== null && (
                  <span
                    className={`inline-flex items-center gap-0.5 text-[11px] font-semibold ${
                      deltaBmi > 0
                        ? "text-amber-700"
                        : deltaBmi < 0
                          ? "text-sky-700"
                          : "text-slate-500"
                    }`}
                  >
                    {deltaBmi > 0 ? <TrendingUp size={12} /> : <TrendingDown size={12} />}
                    {deltaBmi >= 0 ? `+${deltaBmi.toFixed(2)}` : deltaBmi.toFixed(2)}
                  </span>
                )}
              </div>
              <div className="text-[11px] text-slate-400 mt-0.5">
                {activePoint?.weightKg && activePoint?.heightCm
                  ? `${activePoint.weightKg} kg • ${activePoint.heightCm} cm`
                  : "Chưa đủ cân nặng & chiều cao"}
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 p-3.5 bg-white">
              <div className="text-slate-500">Z-score (BAZ)</div>
              <div className="mt-1 text-2xl font-bold text-slate-900">
                {activePoint?.bmiZScore !== null && activePoint?.bmiZScore !== undefined
                  ? `${activePoint.bmiZScore >= 0 ? "+" : ""}${activePoint.bmiZScore.toFixed(2)} SD`
                  : "—"}
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                Chuẩn: {whoStandardLabel}
              </div>
            </div>

            <div className="rounded-2xl border border-emerald-200 p-3.5 bg-emerald-50/50">
              <div className="text-emerald-800 font-semibold">Ngưỡng BMI bình thường</div>
              <div className="mt-1 text-xl font-bold text-emerald-800">
                {activeThresholds
                  ? `${activeThresholds.normalMin.toFixed(1)} – ${activeThresholds.normalMax.toFixed(1)}`
                  : "—"}
              </div>
              <div className="text-[11px] text-emerald-700/80 mt-0.5">
                {activeThresholds
                  ? `Trung vị: ${activeThresholds.median.toFixed(1)} • TC ≥ ${activeThresholds.overweightMin.toFixed(1)}`
                  : "Cần dữ liệu để đối chiếu"}
              </div>
            </div>
          </div>

          {/* WHO BMI Growth SVG Chart */}
          <div className="rounded-2xl border border-slate-200 p-4 bg-white space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="font-bold text-slate-800">
                Biểu đồ diễn tiến BMI theo tuổi (so với vùng chuẩn WHO)
              </div>
              <div className="flex flex-wrap items-center gap-2.5 text-[10.5px] text-slate-600">
                <span className="inline-flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-xs bg-emerald-200 border border-emerald-400" />
                  Bình thường (-2SD..+1SD)
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-xs bg-amber-100 border border-amber-300" />
                  +1SD..+2SD
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-xs bg-violet-100 border border-violet-300" />
                  &gt;+2SD
                </span>
              </div>
            </div>

            {chartModel ? (
              <div className="w-full overflow-x-auto">
                <svg
                  viewBox={`0 0 ${chartModel.W} ${chartModel.H}`}
                  className="w-full h-auto min-w-[420px] select-none"
                  role="img"
                  aria-label={`Biểu đồ BMI của trẻ ${student.fullName}`}
                >
                  {/* WHO background zones */}
                  <path d={chartModel.underBand} fill="#fff1f2" />
                  <path d={chartModel.normalBand} fill="#ecfdf5" />
                  <path d={chartModel.riskBand} fill="#fffbeb" />
                  <path d={chartModel.overBand} fill="#f5f3ff" />

                  {/* Horizontal gridlines & Y labels */}
                  {chartModel.yTicks.map((v) => {
                    const y = chartModel.yOf(v);
                    return (
                      <g key={v}>
                        <line
                          x1={chartModel.padL}
                          x2={chartModel.W - chartModel.padR}
                          y1={y}
                          y2={y}
                          stroke="#e2e8f0"
                          strokeWidth="1"
                        />
                        <text
                          x={chartModel.padL - 6}
                          y={y + 3}
                          textAnchor="end"
                          fontSize="10"
                          fill="#64748b"
                        >
                          {v}
                        </text>
                      </g>
                    );
                  })}

                  {/* X ticks (age in months) */}
                  {chartModel.xTicks.map((m) => {
                    const x = chartModel.xOf(m);
                    return (
                      <g key={m}>
                        <line
                          x1={x}
                          x2={x}
                          y1={chartModel.padT}
                          y2={chartModel.H - chartModel.padB}
                          stroke="#e2e8f0"
                          strokeDasharray="2 3"
                          strokeWidth="1"
                        />
                        <text
                          x={x}
                          y={chartModel.H - 10}
                          textAnchor="middle"
                          fontSize="10"
                          fill="#64748b"
                        >
                          {m} th
                        </text>
                      </g>
                    );
                  })}

                  {/* WHO reference curves */}
                  <path
                    d={chartModel.lineNeg2}
                    fill="none"
                    stroke="#f97316"
                    strokeWidth="1.2"
                    strokeDasharray="4 3"
                  />
                  <path
                    d={chartModel.lineMed}
                    fill="none"
                    stroke="#10b981"
                    strokeWidth="1.4"
                    strokeDasharray="5 3"
                  />
                  <path
                    d={chartModel.linePos1}
                    fill="none"
                    stroke="#f59e0b"
                    strokeWidth="1.2"
                    strokeDasharray="4 3"
                  />
                  <path
                    d={chartModel.linePos2}
                    fill="none"
                    stroke="#8b5cf6"
                    strokeWidth="1.2"
                    strokeDasharray="4 3"
                  />

                  {/* Student BMI progression line */}
                  {chartModel.bmiPoints.length > 1 && (
                    <path
                      d={chartModel.studentLine}
                      fill="none"
                      stroke="#0f172a"
                      strokeWidth="2.2"
                    />
                  )}

                  {/* Student data points */}
                  {chartModel.bmiPoints.map((p) => {
                    const cx = chartModel.xOf(p.ageMonths);
                    const cy = chartModel.yOf(p.bmi as number);
                    const color = bmiPointColor(p.bmiStatus);
                    return (
                      <g key={p.round.id}>
                        <circle
                          cx={cx}
                          cy={cy}
                          r={p.isCurrent ? 6 : 4.5}
                          fill={color}
                          stroke="#ffffff"
                          strokeWidth="2"
                        >
                          <title>
                            {`Lần ${p.round.roundNumber} (${formatShortVnDate(p.round.checkDate)}): BMI ${p.bmi?.toFixed(2)} (${bmiStatusLabelVi(p.bmiStatus)})`}
                          </title>
                        </circle>
                        <text
                          x={cx}
                          y={cy - 10}
                          textAnchor="middle"
                          fontSize="10"
                          fontWeight="700"
                          fill="#0f172a"
                        >
                          {p.bmi?.toFixed(1)}
                        </text>
                      </g>
                    );
                  })}
                </svg>
              </div>
            ) : (
              <div className="py-8 text-center text-slate-400">
                Cần nhập cả cân nặng và chiều cao ít nhất 1 đợt để hiển thị biểu đồ BMI.
              </div>
            )}
          </div>

          {/* History Table across all rounds */}
          <div className="rounded-2xl border border-slate-200 overflow-hidden bg-white">
            <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 font-bold text-slate-800">
              Lịch sử cân đo & BMI qua các đợt ({timeline.length} đợt)
            </div>
            {timeline.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-50/70 text-slate-600 border-b border-slate-200 text-[11px]">
                      <th className="px-3 py-2 text-left">Đợt</th>
                      <th className="px-2 py-2 text-center">Ngày đo</th>
                      <th className="px-2 py-2 text-center">Tháng tuổi</th>
                      <th className="px-2 py-2 text-center">Nặng</th>
                      <th className="px-2 py-2 text-center">Cao</th>
                      <th className="px-2 py-2 text-center">BMI</th>
                      <th className="px-2 py-2 text-center">Z-score</th>
                      <th className="px-3 py-2 text-left">Phân loại BMI</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {timeline.map((p) => (
                      <tr
                        key={p.round.id}
                        className={p.isCurrent ? "bg-orange-50/50" : ""}
                      >
                        <td className="px-3 py-2 font-semibold text-slate-800 whitespace-nowrap">
                          Lần {p.round.roundNumber}
                          {p.isCurrent && (
                            <span className="ml-1.5 px-1.5 py-0.5 text-[10px] rounded bg-orange-100 text-orange-700">
                              Đang xem
                            </span>
                          )}
                        </td>
                        <td className="px-2 py-2 text-center text-slate-600 whitespace-nowrap">
                          {formatShortVnDate(p.round.checkDate)}
                        </td>
                        <td className="px-2 py-2 text-center text-slate-600">
                          {p.completedAgeMonths !== null ? `${p.completedAgeMonths} th` : "—"}
                        </td>
                        <td className="px-2 py-2 text-center font-medium">
                          {p.weightKg ?? "—"}
                        </td>
                        <td className="px-2 py-2 text-center font-medium">
                          {p.heightCm ?? "—"}
                        </td>
                        <td className="px-2 py-2 text-center font-bold text-slate-900">
                          {p.bmi !== null ? p.bmi.toFixed(2) : "—"}
                        </td>
                        <td className="px-2 py-2 text-center text-slate-600">
                          {p.bmiZScore !== null
                            ? `${p.bmiZScore >= 0 ? "+" : ""}${p.bmiZScore.toFixed(2)}`
                            : "—"}
                        </td>
                        <td className="px-3 py-2 whitespace-nowrap">
                          <span
                            className={`inline-flex px-2 py-0.5 rounded-full text-[11px] font-semibold border ${bmiBadgeClass(
                              p.bmiStatus,
                            )}`}
                          >
                            {bmiStatusLabelVi(p.bmiStatus)}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="p-4 text-center text-slate-400">
                Chưa có lịch sử cân đo cho bé này.
              </div>
            )}
          </div>

          {/* Parent guidance composer */}
          <div className="rounded-2xl border border-orange-200 bg-orange-50/40 p-4 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="font-bold text-slate-800">
                Gợi ý trao đổi dinh dưỡng gửi phụ huynh
              </div>
              <button
                type="button"
                onClick={() => void handleCopyGuidance()}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-orange-500 hover:bg-orange-600 text-white font-semibold text-[11.5px] cursor-pointer"
              >
                {copied ? <Check size={13} /> : <Copy size={13} />}
                {copied ? "Đã sao chép!" : "Sao chép gửi Zalo"}
              </button>
            </div>
            <textarea
              rows={4}
              value={guidanceText}
              onChange={(e) => setGuidanceText(e.target.value)}
              className="w-full rounded-xl border border-orange-200 bg-white p-3 text-xs text-slate-700 leading-relaxed focus:border-orange-400 outline-none"
            />
          </div>
        </div>
      </div>
    </div>
  );
};
