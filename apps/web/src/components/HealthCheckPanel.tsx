import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Activity,
  FileSpreadsheet,
  Filter,
  Loader2,
  Plus,
  RefreshCw,
  Save,
  Settings2,
  Trash2,
  Upload,
} from "lucide-react";
import {
  bmiStatusLabelVi,
  bmiStatusShortLabelVi,
  buildHealthCheckXlsxBlob,
  calculateAgeMonths,
  calculateBmi,
  calculateCompletedAgeMonths,
  classifyChildGrowthWho,
  formatShortVnDate,
  parseClassroomExcelBuffer,
  sanitizeVietnameseFileName,
  summarizeHealthRound,
  type BmiStatus,
  type ClassProfile,
  type HealthCheckRound,
  type HealthMeasurement,
  type HeightStatus,
  type ParsedClassroomExcel,
  type SchoolYear,
  type Student,
  type WeightStatus,
} from "@mamnonstudio/shared";
import { downloadBlob } from "../lib/download";
import { bmiBadgeClass, StudentBmiDrawer } from "./StudentBmiDrawer";

interface HealthCheckPanelProps {
  profile: ClassProfile;
  schoolYear: SchoolYear | null;
  students: Student[];
  healthRounds: HealthCheckRound[];
  healthMeasurements: HealthMeasurement[];
  onSaveRound: (
    round: Partial<HealthCheckRound> & { checkDate: string; roundNumber: number },
  ) => Promise<string>;
  onDeleteRound: (roundId: string) => Promise<void>;
  onSaveMeasurements: (
    roundId: string,
    measurements: Array<{
      studentId: string;
      weightKg: number | null;
      heightCm: number | null;
      weightStatus: WeightStatus;
      heightStatus: HeightStatus;
      bmiStatus: BmiStatus;
      manualOverride: boolean;
      note?: string;
    }>,
  ) => Promise<void>;
  onImportExcel: (parsed: ParsedClassroomExcel) => Promise<void>;
}

interface DraftRow {
  studentId: string;
  weightText: string;
  heightText: string;
  weightStatus: WeightStatus;
  heightStatus: HeightStatus;
  bmiStatus: BmiStatus;
  manualOverride: boolean;
  note: string;
}

function parsePositiveNum(text: string): number | null {
  const cleaned = text.trim().replace(",", ".");
  if (!cleaned) return null;
  const n = Number(cleaned);
  return Number.isFinite(n) && n > 0 ? n : null;
}

export const HealthCheckPanel: React.FC<HealthCheckPanelProps> = ({
  profile,
  schoolYear,
  students,
  healthRounds,
  healthMeasurements,
  onSaveRound,
  onDeleteRound,
  onSaveMeasurements,
  onImportExcel,
}) => {
  const activeStudents = useMemo(() => students.filter((s) => s.isActive), [students]);
  const [selectedRoundId, setSelectedRoundId] = useState<string>(healthRounds[0]?.id ?? "");
  const [showMetaForm, setShowMetaForm] = useState(false);
  const [savingMeta, setSavingMeta] = useState(false);
  const [savingRows, setSavingRows] = useState(false);
  const [creatingRound, setCreatingRound] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [importing, setImporting] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  const [autoWho, setAutoWho] = useState(true);
  const [bmiFilter, setBmiFilter] = useState<BmiStatus | "all">("all");
  const [drawerStudentId, setDrawerStudentId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (healthRounds.length === 0) {
      setSelectedRoundId("");
      return;
    }
    if (!healthRounds.some((r) => r.id === selectedRoundId)) {
      setSelectedRoundId(healthRounds[0].id);
    }
  }, [healthRounds, selectedRoundId]);

  const currentRound = useMemo(
    () => healthRounds.find((r) => r.id === selectedRoundId) ?? null,
    [healthRounds, selectedRoundId],
  );

  const previousRound = useMemo(() => {
    if (!currentRound) return null;
    const earlier = healthRounds.filter(
      (r) => r.id !== currentRound.id && r.roundNumber < currentRound.roundNumber,
    );
    return earlier.length > 0 ? earlier[earlier.length - 1] : null;
  }, [healthRounds, currentRound]);

  const prevMeasByStudent = useMemo(() => {
    const map = new Map<string, HealthMeasurement>();
    if (!previousRound) return map;
    for (const m of healthMeasurements) {
      if (m.roundId === previousRound.id) map.set(m.studentId, m);
    }
    return map;
  }, [previousRound, healthMeasurements]);

  // Round metadata draft
  const [metaDraft, setMetaDraft] = useState({
    roundNumber: 1,
    title: "",
    checkDate: new Date().toISOString().slice(0, 10),
    authorityName: "",
    campusName: "",
    locationName: "",
    principalName: "",
  });

  useEffect(() => {
    if (!currentRound) return;
    setMetaDraft({
      roundNumber: currentRound.roundNumber,
      title: currentRound.title,
      checkDate: currentRound.checkDate,
      authorityName: currentRound.authorityName,
      campusName: currentRound.campusName,
      locationName: currentRound.locationName,
      principalName: currentRound.principalName,
    });
  }, [currentRound]);

  // Row draft per student
  const [drafts, setDrafts] = useState<Record<string, DraftRow>>({});

  useEffect(() => {
    if (!currentRound) {
      setDrafts({});
      return;
    }
    const existingMap = new Map(
      healthMeasurements
        .filter((m) => m.roundId === currentRound.id)
        .map((m) => [m.studentId, m]),
    );
    const next: Record<string, DraftRow> = {};
    for (const st of activeStudents) {
      const m = existingMap.get(st.id);
      const hasNumeric = Boolean((m?.weightKg && m.weightKg > 0) || (m?.heightCm && m.heightCm > 0));
      const isUnclassified =
        (m?.weightStatus ?? "none") === "none" &&
        (m?.heightStatus ?? "none") === "none" &&
        ((m?.bmiStatus ?? "none") === "none" || m?.bmiStatus === "normal");

      if (hasNumeric && !m?.manualOverride && isUnclassified) {
        const who = classifyChildGrowthWho({
          gender: st.gender,
          birthDate: st.birthDate,
          checkDate: currentRound.checkDate,
          weightKg: m?.weightKg ?? null,
          heightCm: m?.heightCm ?? null,
        });
        next[st.id] = {
          studentId: st.id,
          weightText: m?.weightKg ? String(m.weightKg) : "",
          heightText: m?.heightCm ? String(m.heightCm) : "",
          weightStatus: who.weightStatus,
          heightStatus: who.heightStatus,
          bmiStatus: who.bmiStatus,
          manualOverride: false,
          note: m?.note ?? "",
        };
      } else {
        next[st.id] = {
          studentId: st.id,
          weightText: m?.weightKg ? String(m.weightKg) : "",
          heightText: m?.heightCm ? String(m.heightCm) : "",
          weightStatus: m?.weightStatus ?? "none",
          heightStatus: m?.heightStatus ?? "none",
          bmiStatus: m?.bmiStatus ?? "none",
          manualOverride: m?.manualOverride ?? false,
          note: m?.note ?? "",
        };
      }
    }
    setDrafts(next);
  }, [currentRound, activeStudents, healthMeasurements]);

  const draftMeasurements: HealthMeasurement[] = useMemo(() => {
    if (!currentRound) return [];
    return activeStudents.map((st) => {
      const d = drafts[st.id];
      return {
        roundId: currentRound.id,
        studentId: st.id,
        weightKg: d ? parsePositiveNum(d.weightText) : null,
        heightCm: d ? parsePositiveNum(d.heightText) : null,
        weightStatus: d?.weightStatus ?? "none",
        heightStatus: d?.heightStatus ?? "none",
        bmiStatus: d?.bmiStatus ?? "none",
        manualOverride: d?.manualOverride ?? false,
        note: d?.note ?? "",
      };
    });
  }, [currentRound, activeStudents, drafts]);

  const summary = useMemo(
    () => summarizeHealthRound(activeStudents, draftMeasurements),
    [activeStudents, draftMeasurements],
  );

  const visibleStudents = useMemo(() => {
    if (bmiFilter === "all") return activeStudents;
    return activeStudents.filter((st) => (drafts[st.id]?.bmiStatus ?? "none") === bmiFilter);
  }, [activeStudents, drafts, bmiFilter]);

  const drawerStudent = useMemo(
    () => activeStudents.find((s) => s.id === drawerStudentId) ?? null,
    [activeStudents, drawerStudentId],
  );

  const drawerDraftMeasurement = useMemo(() => {
    if (!drawerStudentId) return undefined;
    const d = drafts[drawerStudentId];
    if (!d) return undefined;
    return {
      weightKg: parsePositiveNum(d.weightText),
      heightCm: parsePositiveNum(d.heightText),
      bmiStatus: d.bmiStatus,
      manualOverride: d.manualOverride,
      note: d.note,
    };
  }, [drawerStudentId, drafts]);

  const handleCreateNewRound = async () => {
    setCreatingRound(true);
    try {
      const nextNum =
        healthRounds.reduce((max, r) => Math.max(max, r.roundNumber), 0) + 1;
      const last = healthRounds[healthRounds.length - 1];
      const today = new Date().toISOString().slice(0, 10);
      const [y, m] = today.split("-");
      const newId = await onSaveRound({
        roundNumber: nextNum,
        title: `KẾT QUẢ CÂN ĐO SỨC KHỎE THÁNG ${Number(m)}/${y}`,
        checkDate: today,
        authorityName: last?.authorityName ?? "",
        campusName: last?.campusName ?? "",
        locationName: last?.locationName ?? "",
        principalName: last?.principalName ?? "",
      });
      setSelectedRoundId(newId);
      setShowMetaForm(true);
    } finally {
      setCreatingRound(false);
    }
  };

  const handleSaveMeta = async () => {
    if (!currentRound) return;
    setSavingMeta(true);
    try {
      await onSaveRound({
        id: currentRound.id,
        ...metaDraft,
      });
      setShowMetaForm(false);
    } finally {
      setSavingMeta(false);
    }
  };

  const updateMeasurementNumeric = (
    st: Student,
    field: "weightText" | "heightText",
    value: string,
  ) => {
    const checkDate = currentRound?.checkDate ?? new Date().toISOString().slice(0, 10);
    setDrafts((prev) => {
      const cur = prev[st.id] ?? {
        studentId: st.id,
        weightText: "",
        heightText: "",
        weightStatus: "none" as WeightStatus,
        heightStatus: "none" as HeightStatus,
        bmiStatus: "normal" as BmiStatus,
        manualOverride: false,
        note: "",
      };
      const nextRow: DraftRow = { ...cur, [field]: value };
      if (!autoWho) {
        return {
          ...prev,
          [st.id]: nextRow,
        };
      }
      const w = parsePositiveNum(nextRow.weightText);
      const h = parsePositiveNum(nextRow.heightText);
      const who = classifyChildGrowthWho({
        gender: st.gender,
        birthDate: st.birthDate,
        checkDate,
        weightKg: w,
        heightCm: h,
      });
      return {
        ...prev,
        [st.id]: {
          ...nextRow,
          weightStatus: who.weightStatus,
          heightStatus: who.heightStatus,
          bmiStatus: who.bmiStatus,
          manualOverride: false,
        },
      };
    });
  };

  const recalculateRowWho = (st: Student) => {
    if (!currentRound) return;
    setDrafts((prev) => {
      const cur = prev[st.id];
      if (!cur) return prev;
      const who = classifyChildGrowthWho({
        gender: st.gender,
        birthDate: st.birthDate,
        checkDate: currentRound.checkDate,
        weightKg: parsePositiveNum(cur.weightText),
        heightCm: parsePositiveNum(cur.heightText),
      });
      return {
        ...prev,
        [st.id]: {
          ...cur,
          weightStatus: who.weightStatus,
          heightStatus: who.heightStatus,
          bmiStatus: who.bmiStatus,
          manualOverride: false,
        },
      };
    });
  };

  const setManualFlag = (
    studentId: string,
    patch: Partial<Pick<DraftRow, "weightStatus" | "heightStatus" | "bmiStatus">>,
  ) => {
    setDrafts((prev) => {
      const cur = prev[studentId];
      if (!cur) return prev;
      return {
        ...prev,
        [studentId]: {
          ...cur,
          ...patch,
          manualOverride: true,
        },
      };
    });
  };

  const handleRecalculateAllWho = () => {
    if (!currentRound) return;
    setDrafts((prev) => {
      const next = { ...prev };
      for (const st of activeStudents) {
        const cur = next[st.id];
        if (!cur) continue;
        const w = parsePositiveNum(cur.weightText);
        const h = parsePositiveNum(cur.heightText);
        const who = classifyChildGrowthWho({
          gender: st.gender,
          birthDate: st.birthDate,
          checkDate: currentRound.checkDate,
          weightKg: w,
          heightCm: h,
        });
        next[st.id] = {
          ...cur,
          weightStatus: who.weightStatus,
          heightStatus: who.heightStatus,
          bmiStatus: who.bmiStatus,
          manualOverride: false,
        };
      }
      return next;
    });
  };

  const handleSaveAllRows = async () => {
    if (!currentRound) return;
    setSavingRows(true);
    try {
      await onSaveMeasurements(
        currentRound.id,
        draftMeasurements.map((m) => ({
          studentId: m.studentId,
          weightKg: m.weightKg ?? null,
          heightCm: m.heightCm ?? null,
          weightStatus: m.weightStatus,
          heightStatus: m.heightStatus,
          bmiStatus: m.bmiStatus,
          manualOverride: m.manualOverride,
          note: m.note,
        })),
      );
    } finally {
      setSavingRows(false);
    }
  };

  const handleExportXlsx = async () => {
    if (!currentRound) return;
    setExporting(true);
    try {
      const previousMeasurements = previousRound
        ? healthMeasurements.filter((m) => m.roundId === previousRound.id)
        : undefined;
      const blob = await buildHealthCheckXlsxBlob({
        round: currentRound,
        students: activeStudents,
        measurements: draftMeasurements,
        profile,
        schoolYearName: schoolYear?.name || "2026-2027",
        previousMeasurements,
        previousRoundNumber: previousRound?.roundNumber,
      });
      const fileName = `${sanitizeVietnameseFileName(profile.className)}_CanDo_Lan${
        currentRound.roundNumber
      }_${currentRound.checkDate}.xlsx`;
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

      {/* Round selector & actions */}
      <div className="bg-white rounded-2xl border border-slate-200/90 p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          {healthRounds.map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => setSelectedRoundId(r.id)}
              className={`px-3 py-1.5 rounded-xl font-semibold transition cursor-pointer ${
                r.id === selectedRoundId
                  ? "bg-orange-500 text-white shadow-xs"
                  : "bg-slate-100 hover:bg-slate-200 text-slate-700"
              }`}
            >
              Lần {r.roundNumber} ({formatShortVnDate(r.checkDate)})
            </button>
          ))}
          <button
            type="button"
            disabled={creatingRound}
            onClick={() => void handleCreateNewRound()}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-dashed border-orange-300 text-orange-700 hover:bg-orange-50 font-semibold cursor-pointer"
          >
            <Plus size={14} />
            Tạo đợt cân đo
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={importing}
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 hover:bg-slate-50 font-semibold text-slate-700 cursor-pointer"
          >
            {importing ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />}
            {importing ? "Đang nhập..." : "Nhập từ Excel (.xlsx)"}
          </button>
          {currentRound && (
            <>
              <button
                type="button"
                onClick={() => setShowMetaForm((v) => !v)}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-200 hover:bg-slate-50 font-semibold text-slate-700 cursor-pointer"
              >
                <Settings2 size={14} />
                Thông tin biểu mẫu
              </button>
              <button
                type="button"
                disabled={exporting}
                onClick={() => void handleExportXlsx()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold shadow-xs cursor-pointer"
              >
                {exporting ? (
                  <Loader2 size={14} className="animate-spin" />
                ) : (
                  <FileSpreadsheet size={14} />
                )}
                Xuất Excel (.xlsx)
              </button>
              <button
                type="button"
                disabled={savingRows}
                onClick={() => void handleSaveAllRows()}
                className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-orange-500 hover:bg-orange-600 text-white font-semibold shadow-xs cursor-pointer"
              >
                <Save size={14} />
                {savingRows ? "Đang lưu..." : "Lưu cân đo"}
              </button>
            </>
          )}
        </div>
      </div>

      {importError && (
        <div className="bg-rose-50 border border-rose-200 text-rose-700 rounded-xl px-4 py-2.5 text-xs font-medium">
          {importError}
        </div>
      )}

      {!currentRound && (
        <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-8 text-center space-y-3">
          <div className="text-sm font-bold text-slate-800">
            Chưa có đợt cân đo sức khỏe nào
          </div>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            Cô có thể bấm <strong>Nhập từ Excel (.xlsx)</strong> để nạp ngay file{" "}
            <em>Cân đo năm học</em> có sẵn (tự động nhập danh sách trẻ + ngày sinh + kết quả), hoặc
            bấm <strong>Tạo đợt cân đo</strong> để nhập trực tiếp.
          </p>
        </div>
      )}

      {/* Editable form metadata */}
      {currentRound && showMetaForm && (
        <div className="bg-orange-50/40 rounded-2xl border border-orange-200 p-4 space-y-3 text-xs">
          <div className="flex items-center justify-between">
            <div className="font-bold text-slate-800">
              Thông tin tiêu đề & chân ký khi xuất Excel (Lần {metaDraft.roundNumber})
            </div>
            <button
              type="button"
              onClick={() => {
                if (window.confirm(`Xóa đợt cân đo Lần ${currentRound.roundNumber}?`)) {
                  void onDeleteRound(currentRound.id);
                }
              }}
              className="inline-flex items-center gap-1 text-rose-600 hover:text-rose-700 font-semibold cursor-pointer"
            >
              <Trash2 size={13} />
              Xóa đợt này
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <label className="space-y-1">
              <span className="font-semibold text-slate-600">Tiêu đề bảng</span>
              <input
                type="text"
                value={metaDraft.title}
                onChange={(e) => setMetaDraft((p) => ({ ...p, title: e.target.value }))}
                placeholder="KẾT QUẢ CÂN ĐO SỨC KHỎE THÁNG 9/2026"
                className="w-full px-3 py-1.5 rounded-xl border border-slate-200 bg-white"
              />
            </label>
            <label className="space-y-1">
              <span className="font-semibold text-slate-600">Ngày cân đo</span>
              <input
                type="date"
                value={metaDraft.checkDate}
                onChange={(e) => setMetaDraft((p) => ({ ...p, checkDate: e.target.value }))}
                className="w-full px-3 py-1.5 rounded-xl border border-slate-200 bg-white"
              />
            </label>
            <label className="space-y-1">
              <span className="font-semibold text-slate-600">Đợt số (Lần)</span>
              <input
                type="number"
                min={1}
                max={12}
                value={metaDraft.roundNumber}
                onChange={(e) =>
                  setMetaDraft((p) => ({ ...p, roundNumber: Number(e.target.value) || 1 }))
                }
                className="w-full px-3 py-1.5 rounded-xl border border-slate-200 bg-white"
              />
            </label>
            <label className="space-y-1">
              <span className="font-semibold text-slate-600">Đơn vị chủ quản (UBND)</span>
              <input
                type="text"
                value={metaDraft.authorityName}
                onChange={(e) => setMetaDraft((p) => ({ ...p, authorityName: e.target.value }))}
                placeholder="UBND PHƯỜNG TRƯỜNG THI"
                className="w-full px-3 py-1.5 rounded-xl border border-slate-200 bg-white"
              />
            </label>
            <label className="space-y-1">
              <span className="font-semibold text-slate-600">Điểm trường</span>
              <input
                type="text"
                value={metaDraft.campusName}
                onChange={(e) => setMetaDraft((p) => ({ ...p, campusName: e.target.value }))}
                placeholder="Điểm trường 2"
                className="w-full px-3 py-1.5 rounded-xl border border-slate-200 bg-white"
              />
            </label>
            <label className="space-y-1">
              <span className="font-semibold text-slate-600">Địa danh & Hiệu trưởng</span>
              <div className="grid grid-cols-2 gap-1.5">
                <input
                  type="text"
                  value={metaDraft.locationName}
                  onChange={(e) => setMetaDraft((p) => ({ ...p, locationName: e.target.value }))}
                  placeholder="Trường Thi"
                  className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white"
                />
                <input
                  type="text"
                  value={metaDraft.principalName}
                  onChange={(e) => setMetaDraft((p) => ({ ...p, principalName: e.target.value }))}
                  placeholder="Tên Hiệu trưởng"
                  className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white"
                />
              </div>
            </label>
          </div>
          <div className="flex justify-end">
            <button
              type="button"
              disabled={savingMeta}
              onClick={() => void handleSaveMeta()}
              className="px-4 py-1.5 rounded-xl bg-orange-500 hover:bg-orange-600 text-white font-semibold cursor-pointer"
            >
              {savingMeta ? "Đang lưu..." : "Lưu thông tin biểu mẫu"}
            </button>
          </div>
        </div>
      )}

      {/* KPI Strip */}
      {currentRound && (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs">
            <div className="bg-white rounded-2xl border border-slate-200/80 p-3.5">
              <div className="text-slate-500">Đã cân đo</div>
              <div className="text-xl font-bold text-slate-900 mt-0.5">
                {summary.measuredCount}/{summary.totalActive}
              </div>
            </div>
            <div className="bg-emerald-50/70 rounded-2xl border border-emerald-200 p-3.5">
              <div className="text-emerald-700 font-semibold">CN Bình thường</div>
              <div className="text-xl font-bold text-emerald-700 mt-0.5">
                {summary.weightNormal}{" "}
                <span className="text-xs font-semibold">({summary.pct.weightNormal}%)</span>
              </div>
            </div>
            <div className="bg-rose-50/70 rounded-2xl border border-rose-200 p-3.5">
              <div className="text-rose-700 font-semibold">SDDTNC (Nhẹ cân)</div>
              <div className="text-xl font-bold text-rose-700 mt-0.5">
                {summary.underweight}{" "}
                <span className="text-xs font-semibold">({summary.pct.underweight}%)</span>
              </div>
            </div>
            <div className="bg-amber-50/70 rounded-2xl border border-amber-200 p-3.5">
              <div className="text-amber-700 font-semibold">SDDTTC (Thấp còi)</div>
              <div className="text-xl font-bold text-amber-700 mt-0.5">
                {summary.stunted}{" "}
                <span className="text-xs font-semibold">({summary.pct.stunted}%)</span>
              </div>
            </div>
            <div className="bg-violet-50/70 rounded-2xl border border-violet-200 p-3.5">
              <div className="text-violet-700 font-semibold">Thừa cân / Béo phì</div>
              <div className="text-xl font-bold text-violet-700 mt-0.5">
                {summary.overweight} / {summary.obese}{" "}
                <span className="text-xs font-semibold">
                  ({(summary.pct.overweight + summary.pct.obese).toFixed(1)}%)
                </span>
              </div>
            </div>
          </div>

          {/* BMI Distribution Bar & Quick Filter */}
          <div className="bg-white rounded-2xl border border-slate-200/90 p-3.5 space-y-2.5 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex items-center gap-1.5 font-bold text-slate-800">
                <Activity size={14} className="text-orange-500" />
                <span>Đánh giá chỉ số BMI theo tuổi (WHO 2006/2007)</span>
                <span className="font-normal text-slate-500">
                  • Đã tính BMI: <strong className="text-slate-700">{summary.bmiMeasuredCount}</strong>/{summary.totalActive} trẻ
                </span>
              </div>
              {bmiFilter !== "all" && (
                <button
                  type="button"
                  onClick={() => setBmiFilter("all")}
                  className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold cursor-pointer text-[11px]"
                >
                  <Filter size={11} />
                  Đang lọc: {bmiStatusLabelVi(bmiFilter)} ({visibleStudents.length}) — Bỏ lọc
                </button>
              )}
            </div>

            {summary.bmiMeasuredCount > 0 && (
              <div className="w-full h-2.5 rounded-full bg-slate-100 overflow-hidden flex">
                {[
                  { key: "severely_wasted", count: summary.severelyWasted, cls: "bg-rose-500" },
                  { key: "wasted", count: summary.wasted, cls: "bg-orange-400" },
                  { key: "normal", count: summary.bmiNormal, cls: "bg-emerald-500" },
                  { key: "risk_overweight", count: summary.riskOverweight, cls: "bg-amber-400" },
                  { key: "overweight", count: summary.overweight, cls: "bg-violet-500" },
                  { key: "obese", count: summary.obese, cls: "bg-pink-600" },
                ]
                  .filter((seg) => seg.count > 0)
                  .map((seg) => (
                    <div
                      key={seg.key}
                      style={{
                        width: `${(seg.count / summary.bmiMeasuredCount) * 100}%`,
                      }}
                      title={`${bmiStatusLabelVi(seg.key)}: ${seg.count} trẻ`}
                      className={`${seg.cls} h-full transition-all`}
                    />
                  ))}
              </div>
            )}

            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  {
                    key: "all" as const,
                    label: "Tất cả",
                    count: activeStudents.length,
                    pct: null,
                    dot: "bg-slate-400",
                  },
                  {
                    key: "severely_wasted" as const,
                    label: "Gầy còm nặng",
                    count: summary.severelyWasted,
                    pct: summary.pct.severelyWasted,
                    dot: "bg-rose-500",
                  },
                  {
                    key: "wasted" as const,
                    label: "Gầy còm",
                    count: summary.wasted,
                    pct: summary.pct.wasted,
                    dot: "bg-orange-400",
                  },
                  {
                    key: "normal" as const,
                    label: "Bình thường",
                    count: summary.bmiNormal,
                    pct: summary.pct.bmiNormal,
                    dot: "bg-emerald-500",
                  },
                  {
                    key: "risk_overweight" as const,
                    label: "Nguy cơ TC",
                    count: summary.riskOverweight,
                    pct: summary.pct.riskOverweight,
                    dot: "bg-amber-400",
                  },
                  {
                    key: "overweight" as const,
                    label: "Thừa cân",
                    count: summary.overweight,
                    pct: summary.pct.overweight,
                    dot: "bg-violet-500",
                  },
                  {
                    key: "obese" as const,
                    label: "Béo phì",
                    count: summary.obese,
                    pct: summary.pct.obese,
                    dot: "bg-pink-600",
                  },
                ] as const
              ).map((item) => {
                const active = bmiFilter === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => setBmiFilter(item.key)}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl border text-[11px] font-semibold transition cursor-pointer ${
                      active
                        ? "bg-slate-900 text-white border-slate-900"
                        : "bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200"
                    }`}
                  >
                    <span className={`w-2 h-2 rounded-full ${item.dot}`} />
                    <span>{item.label}:</span>
                    <span>{item.count}</span>
                    {item.pct !== null && (
                      <span className={active ? "text-slate-300" : "text-slate-400"}>
                        ({item.pct}%)
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Measurement Table */}
          <div className="bg-white rounded-2xl border border-slate-200/90 overflow-x-auto">
            <div className="px-4 py-2.5 bg-slate-50/90 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 text-[11.5px]">
              <div className="flex flex-wrap items-center gap-3">
                <label className="inline-flex items-center gap-2 font-semibold text-slate-700 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={autoWho}
                    onChange={(e) => setAutoWho(e.target.checked)}
                    className="w-3.5 h-3.5 accent-orange-500 rounded cursor-pointer"
                  />
                  <span>Tự tính phân loại WHO (mặc định)</span>
                </label>
                <span className="text-slate-500">
                  Bấm vào <strong className="text-slate-700">tên trẻ</strong> để xem biểu đồ & hồ sơ BMI; bấm ô <strong className="text-slate-700">x</strong> để chỉnh tay.
                </span>
              </div>
              <button
                type="button"
                onClick={handleRecalculateAllWho}
                title="Tự động tính lại phân loại WHO 2006/2007 (gồm cả BMI 6 mức) cho toàn bộ lớp"
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 font-semibold cursor-pointer"
              >
                <RefreshCw size={12} />
                Tính lại WHO cả lớp
              </button>
            </div>
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50 text-slate-700 border-b border-slate-200">
                  <th rowSpan={2} className="px-2 py-2 border-r border-slate-200 text-center w-9">
                    STT
                  </th>
                  <th
                    rowSpan={2}
                    className="px-3 py-2 border-r border-slate-200 text-left min-w-[160px]"
                  >
                    Họ và tên
                  </th>
                  <th rowSpan={2} className="px-2 py-2 border-r border-slate-200 text-center">
                    Ngày sinh
                  </th>
                  <th
                    rowSpan={2}
                    title={`Số tháng tuổi tròn tính đến ngày cân đo ${formatShortVnDate(currentRound.checkDate)}`}
                    className="px-2 py-2 border-r border-slate-200 text-center whitespace-nowrap"
                  >
                    Tháng tuổi
                  </th>
                  <th rowSpan={2} className="px-2 py-2 border-r border-slate-200 text-center">
                    Giới tính
                  </th>
                  <th
                    colSpan={3}
                    className="px-2 py-1.5 border-r border-slate-200 text-center bg-sky-50/60"
                  >
                    Cân nặng
                  </th>
                  <th
                    colSpan={3}
                    className="px-2 py-1.5 border-r border-slate-200 text-center bg-emerald-50/60"
                  >
                    Chiều cao
                  </th>
                  <th
                    colSpan={2}
                    className="px-2 py-1.5 border-r border-slate-200 text-center bg-orange-50/70"
                  >
                    Chỉ số BMI (WHO)
                  </th>
                  <th
                    colSpan={2}
                    className="px-2 py-1.5 border-r border-slate-200 text-center bg-violet-50/60"
                  >
                    Thừa cân / Béo phì
                  </th>
                  {previousRound && (
                    <th rowSpan={2} className="px-2 py-2 text-center bg-slate-50 min-w-[100px]">
                      So Lần {previousRound.roundNumber}
                    </th>
                  )}
                </tr>
                <tr className="bg-slate-50 text-[11px] text-slate-600 border-b border-slate-200">
                  <th className="px-2 py-1 border-r border-slate-200 text-center w-20">
                    Nặng (kg)
                  </th>
                  <th className="px-1.5 py-1 border-r border-slate-200 text-center w-14">
                    Bình thường
                  </th>
                  <th className="px-1.5 py-1 border-r border-slate-200 text-center w-14">SDDTNC</th>
                  <th className="px-2 py-1 border-r border-slate-200 text-center w-20">
                    Cao (cm)
                  </th>
                  <th className="px-1.5 py-1 border-r border-slate-200 text-center w-14">
                    Bình thường
                  </th>
                  <th className="px-1.5 py-1 border-r border-slate-200 text-center w-14">SDDTTC</th>
                  <th className="px-1.5 py-1 border-r border-slate-200 text-center w-20">
                    BMI / SD
                  </th>
                  <th className="px-1.5 py-1 border-r border-slate-200 text-center min-w-[122px]">
                    Phân loại BMI
                  </th>
                  <th className="px-1.5 py-1 border-r border-slate-200 text-center w-14">
                    Thừa cân
                  </th>
                  <th className="px-1.5 py-1 border-r border-slate-200 text-center w-14">
                    Béo phì
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {visibleStudents.length === 0 && (
                  <tr>
                    <td
                      colSpan={previousRound ? 16 : 15}
                      className="px-4 py-8 text-center text-slate-400"
                    >
                      Không có trẻ nào thuộc nhóm phân loại BMI đã chọn.
                    </td>
                  </tr>
                )}
                {visibleStudents.map((st, idx) => {
                  const row = drafts[st.id] ?? {
                    studentId: st.id,
                    weightText: "",
                    heightText: "",
                    weightStatus: "none" as WeightStatus,
                    heightStatus: "none" as HeightStatus,
                    bmiStatus: "none" as BmiStatus,
                    manualOverride: false,
                    note: "",
                  };
                  const prev = prevMeasByStudent.get(st.id);
                  const completedAgeMonths = calculateCompletedAgeMonths(
                    st.birthDate,
                    currentRound.checkDate,
                  );
                  const exactAgeMonths = calculateAgeMonths(st.birthDate, currentRound.checkDate);
                  const curW = parsePositiveNum(row.weightText);
                  const curH = parsePositiveNum(row.heightText);
                  const whoEval = classifyChildGrowthWho({
                    gender: st.gender,
                    birthDate: st.birthDate,
                    checkDate: currentRound.checkDate,
                    weightKg: curW,
                    heightCm: curH,
                  });
                  const prevBmi = prev ? calculateBmi(prev.weightKg, prev.heightCm) : null;
                  const dW =
                    prev?.weightKg && curW ? Number((curW - prev.weightKg).toFixed(1)) : null;
                  const dH =
                    prev?.heightCm && curH ? Number((curH - prev.heightCm).toFixed(1)) : null;
                  const dBmi =
                    prevBmi !== null && whoEval.bmi !== null
                      ? Number((whoEval.bmi - prevBmi).toFixed(2))
                      : null;

                  return (
                    <tr key={st.id} className="hover:bg-slate-50/60">
                      <td className="px-2 py-1.5 border-r border-slate-100 text-center text-slate-500 font-semibold">
                        {idx + 1}
                      </td>
                      <td className="px-3 py-1.5 border-r border-slate-100 font-semibold text-slate-800 whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setDrawerStudentId(st.id)}
                            title="Xem hồ sơ & biểu đồ BMI của trẻ"
                            className="text-left hover:text-orange-600 hover:underline cursor-pointer"
                          >
                            {st.fullName}
                          </button>
                          {row.manualOverride && (
                            <button
                              type="button"
                              onClick={() => recalculateRowWho(st)}
                              title="Đang chỉnh tay — bấm để tính lại theo chuẩn WHO"
                              className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 hover:bg-amber-200 text-[10px] font-semibold cursor-pointer"
                            >
                              Sửa tay
                              <RefreshCw size={9} />
                            </button>
                          )}
                        </div>
                      </td>
                      <td className="px-2 py-1.5 border-r border-slate-100 text-center text-slate-600 whitespace-nowrap">
                        {formatShortVnDate(st.birthDate) || "—"}
                      </td>
                      <td
                        title={
                          completedAgeMonths !== null
                            ? `Chính xác: ${exactAgeMonths ?? completedAgeMonths} tháng (tính đến ${formatShortVnDate(currentRound.checkDate)})`
                            : "Chưa có ngày sinh — WHO tạm ước lượng mốc 60 tháng"
                        }
                        className="px-2 py-1.5 border-r border-slate-100 text-center text-slate-700 font-medium whitespace-nowrap"
                      >
                        {completedAgeMonths !== null ? `${completedAgeMonths} tháng` : "—"}
                      </td>
                      <td className="px-2 py-1.5 border-r border-slate-100 text-center text-slate-600">
                        {st.gender === "nam" ? "Nam" : st.gender === "nu" ? "Nữ" : "—"}
                      </td>

                      {/* Weight input */}
                      <td className="px-1.5 py-1 border-r border-slate-100">
                        <input
                          type="number"
                          step="0.1"
                          min="5"
                          max="60"
                          value={row.weightText}
                          onChange={(e) =>
                            updateMeasurementNumeric(st, "weightText", e.target.value)
                          }
                          placeholder="kg"
                          className="w-full px-1.5 py-1 text-center rounded-lg border border-slate-200 focus:border-orange-400 outline-none font-semibold"
                        />
                      </td>
                      {/* Weight normal */}
                      <td className="p-0 border-r border-slate-100 text-center">
                        <button
                          type="button"
                          onClick={() =>
                            setManualFlag(st.id, {
                              weightStatus: row.weightStatus === "normal" ? "none" : "normal",
                              bmiStatus:
                                row.weightStatus === "normal" ? row.bmiStatus : "normal",
                            })
                          }
                          className={`w-full h-8 font-bold cursor-pointer transition ${
                            row.weightStatus === "normal"
                              ? "text-emerald-700 bg-emerald-50/70"
                              : "text-slate-300 hover:bg-slate-50"
                          }`}
                        >
                          {row.weightStatus === "normal" ? "x" : ""}
                        </button>
                      </td>
                      {/* SDDTNC */}
                      <td className="p-0 border-r border-slate-100 text-center">
                        <button
                          type="button"
                          onClick={() =>
                            setManualFlag(st.id, {
                              weightStatus:
                                row.weightStatus === "underweight" ? "none" : "underweight",
                              bmiStatus: "normal",
                            })
                          }
                          className={`w-full h-8 font-bold cursor-pointer transition ${
                            row.weightStatus === "underweight"
                              ? "text-rose-700 bg-rose-100/80"
                              : "text-slate-300 hover:bg-slate-50"
                          }`}
                        >
                          {row.weightStatus === "underweight" ? "x" : ""}
                        </button>
                      </td>

                      {/* Height input */}
                      <td className="px-1.5 py-1 border-r border-slate-100">
                        <input
                          type="number"
                          step="0.5"
                          min="50"
                          max="160"
                          value={row.heightText}
                          onChange={(e) =>
                            updateMeasurementNumeric(st, "heightText", e.target.value)
                          }
                          placeholder="cm"
                          className="w-full px-1.5 py-1 text-center rounded-lg border border-slate-200 focus:border-orange-400 outline-none font-semibold"
                        />
                      </td>
                      {/* Height normal */}
                      <td className="p-0 border-r border-slate-100 text-center">
                        <button
                          type="button"
                          onClick={() =>
                            setManualFlag(st.id, {
                              heightStatus: row.heightStatus === "normal" ? "none" : "normal",
                            })
                          }
                          className={`w-full h-8 font-bold cursor-pointer transition ${
                            row.heightStatus === "normal"
                              ? "text-emerald-700 bg-emerald-50/70"
                              : "text-slate-300 hover:bg-slate-50"
                          }`}
                        >
                          {row.heightStatus === "normal" ? "x" : ""}
                        </button>
                      </td>
                      {/* SDDTTC */}
                      <td className="p-0 border-r border-slate-100 text-center">
                        <button
                          type="button"
                          onClick={() =>
                            setManualFlag(st.id, {
                              heightStatus: row.heightStatus === "stunted" ? "none" : "stunted",
                            })
                          }
                          className={`w-full h-8 font-bold cursor-pointer transition ${
                            row.heightStatus === "stunted"
                              ? "text-amber-800 bg-amber-100/80"
                              : "text-slate-300 hover:bg-slate-50"
                          }`}
                        >
                          {row.heightStatus === "stunted" ? "x" : ""}
                        </button>
                      </td>

                      {/* BMI Value + Z-score */}
                      <td
                        title={
                          whoEval.bmiThresholds
                            ? `Ngưỡng BMI bình thường theo tuổi: ${whoEval.bmiThresholds.normalMin.toFixed(1)} – ${whoEval.bmiThresholds.normalMax.toFixed(1)} (Trung vị: ${whoEval.bmiThresholds.median.toFixed(1)})`
                            : "Nhập đủ cân nặng và chiều cao để tính BMI"
                        }
                        className="px-1.5 py-1 border-r border-slate-100 text-center whitespace-nowrap bg-orange-50/20"
                      >
                        {whoEval.bmi !== null ? (
                          <button
                            type="button"
                            onClick={() => setDrawerStudentId(st.id)}
                            className="inline-flex flex-col items-center leading-tight hover:text-orange-600 cursor-pointer"
                          >
                            <span className="font-bold text-slate-800">
                              {whoEval.bmi.toFixed(2)}
                            </span>
                            {whoEval.bmiZScore !== null && (
                              <span className="text-[10px] text-slate-500">
                                {whoEval.bmiZScore >= 0
                                  ? `+${whoEval.bmiZScore.toFixed(2)}`
                                  : whoEval.bmiZScore.toFixed(2)}{" "}
                                SD
                              </span>
                            )}
                          </button>
                        ) : (
                          <span className="text-slate-300">—</span>
                        )}
                      </td>

                      {/* BMI Classification selector + quick drawer open */}
                      <td className="px-1.5 py-1 border-r border-slate-100 text-center bg-orange-50/20">
                        <div className="inline-flex items-center gap-1">
                          <select
                            aria-label={`Phân loại BMI của ${st.fullName}`}
                            value={row.bmiStatus}
                            onChange={(e) => {
                              const nextBmi = e.target.value as BmiStatus;
                              const isOver = nextBmi === "overweight" || nextBmi === "obese";
                              setManualFlag(st.id, {
                                bmiStatus: nextBmi,
                                weightStatus: isOver
                                  ? "none"
                                  : row.weightStatus === "none" && curW
                                    ? "normal"
                                    : row.weightStatus,
                              });
                            }}
                            className={`px-1.5 py-0.5 rounded-lg border text-[11px] font-semibold outline-none cursor-pointer ${bmiBadgeClass(
                              row.bmiStatus,
                            )}`}
                          >
                            <option value="none">—</option>
                            <option value="severely_wasted">
                              {bmiStatusShortLabelVi("severely_wasted")}
                            </option>
                            <option value="wasted">{bmiStatusShortLabelVi("wasted")}</option>
                            <option value="normal">{bmiStatusShortLabelVi("normal")}</option>
                            <option value="risk_overweight">
                              {bmiStatusShortLabelVi("risk_overweight")}
                            </option>
                            <option value="overweight">
                              {bmiStatusShortLabelVi("overweight")}
                            </option>
                            <option value="obese">{bmiStatusShortLabelVi("obese")}</option>
                          </select>
                        </div>
                      </td>

                      {/* Overweight */}
                      <td className="p-0 border-r border-slate-100 text-center">
                        <button
                          type="button"
                          onClick={() =>
                            setManualFlag(st.id, {
                              bmiStatus: row.bmiStatus === "overweight" ? "normal" : "overweight",
                              weightStatus:
                                row.bmiStatus === "overweight" ? "normal" : "none",
                            })
                          }
                          className={`w-full h-8 font-bold cursor-pointer transition ${
                            row.bmiStatus === "overweight"
                              ? "text-violet-700 bg-violet-100/80"
                              : "text-slate-300 hover:bg-slate-50"
                          }`}
                        >
                          {row.bmiStatus === "overweight" ? "x" : ""}
                        </button>
                      </td>
                      {/* Obese */}
                      <td className="p-0 border-r border-slate-100 text-center">
                        <button
                          type="button"
                          onClick={() =>
                            setManualFlag(st.id, {
                              bmiStatus: row.bmiStatus === "obese" ? "normal" : "obese",
                              weightStatus: row.bmiStatus === "obese" ? "normal" : "none",
                            })
                          }
                          className={`w-full h-8 font-bold cursor-pointer transition ${
                            row.bmiStatus === "obese"
                              ? "text-rose-700 bg-rose-100/80"
                              : "text-slate-300 hover:bg-slate-50"
                          }`}
                        >
                          {row.bmiStatus === "obese" ? "x" : ""}
                        </button>
                      </td>

                      {previousRound && (
                        <td className="px-2 py-1 text-center text-[11px] whitespace-nowrap">
                          <div>
                            {dW !== null && (
                              <span
                                className={`mr-1.5 font-semibold ${
                                  dW >= 0 ? "text-emerald-700" : "text-rose-600"
                                }`}
                              >
                                {dW >= 0 ? `+${dW}` : dW}kg
                              </span>
                            )}
                            {dH !== null && (
                              <span className="font-semibold text-sky-700">
                                {dH >= 0 ? `+${dH}` : dH}cm
                              </span>
                            )}
                          </div>
                          {dBmi !== null && (
                            <div className="text-[10px] text-orange-700 font-semibold">
                              BMI {dBmi >= 0 ? `+${dBmi}` : dBmi}
                            </div>
                          )}
                          {dW === null && dH === null && dBmi === null && (
                            <span className="text-slate-300">—</span>
                          )}
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}

      <StudentBmiDrawer
        student={drawerStudent}
        currentRound={currentRound}
        allRounds={healthRounds}
        allMeasurements={healthMeasurements}
        currentDraftMeasurement={drawerDraftMeasurement}
        onClose={() => setDrawerStudentId(null)}
      />
    </div>
  );
};
