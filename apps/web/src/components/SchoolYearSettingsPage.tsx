import React, { useEffect, useState } from "react";
import { CalendarDays, Plus, RotateCcw, Save, School, Settings, Trash2 } from "lucide-react";
import {
  formatShortVnDate,
  type BreakWeek,
  type ClassProfile,
  type SchoolYear,
} from "@mamnonstudio/shared";

interface SchoolYearSettingsPageProps {
  profile: ClassProfile;
  schoolYear: SchoolYear | null;
  onSave: (profile: ClassProfile, schoolYear: SchoolYear | null) => Promise<void>;
}

export const SchoolYearSettingsPage: React.FC<SchoolYearSettingsPageProps> = ({
  profile,
  schoolYear,
  onSave,
}) => {
  const [pDraft, setPDraft] = useState<ClassProfile>(profile);
  const [yDraft, setYDraft] = useState<SchoolYear | null>(schoolYear);
  const [newBreakDate, setNewBreakDate] = useState("");
  const [newBreakLabel, setNewBreakLabel] = useState("Nghỉ Tết Nguyên Đán");
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setPDraft(profile);
    setYDraft(schoolYear);
    setDirty(false);
  }, [profile, schoolYear]);

  const updateProfile = (patch: Partial<ClassProfile>) => {
    setPDraft((prev) => ({ ...prev, ...patch }));
    setDirty(true);
  };

  const updateYear = (patch: Partial<SchoolYear>) => {
    setYDraft((prev) => (prev ? { ...prev, ...patch } : prev));
    setDirty(true);
  };

  const addBreak = () => {
    if (!yDraft || !newBreakDate) return;
    const next: BreakWeek = {
      startDate: newBreakDate,
      label: newBreakLabel.trim() || "Tuần nghỉ",
    };
    setYDraft({ ...yDraft, breakWeeks: [...yDraft.breakWeeks, next] });
    setNewBreakDate("");
    setDirty(true);
  };

  const removeBreak = (idx: number) => {
    if (!yDraft) return;
    setYDraft({
      ...yDraft,
      breakWeeks: yDraft.breakWeeks.filter((_, i) => i !== idx),
    });
    setDirty(true);
  };

  const handleReset = () => {
    setPDraft(profile);
    setYDraft(schoolYear);
    setNewBreakDate("");
    setDirty(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await onSave(pDraft, yDraft);
      setDirty(false);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="w-full p-4 sm:p-6 space-y-5">
      {/* Header trang */}
      <div className="bg-white rounded-2xl border border-slate-200/90 p-4 sm:p-5 shadow-xs flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-start gap-3 min-w-0">
          <div className="w-10 h-10 rounded-2xl bg-orange-100 text-orange-600 flex items-center justify-center shrink-0">
            <Settings size={20} />
          </div>
          <div className="min-w-0">
            <h2 className="text-lg font-bold text-slate-900">
              Thông tin Lớp & Lịch Năm học 35 tuần
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Thông tin lớp sẽ tự động điền vào các biểu mẫu Word/Excel; thay đổi lịch năm học sẽ
              tự động tính lại ngày học T2–T6 của các tuần.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          {dirty && (
            <button
              type="button"
              disabled={busy}
              onClick={handleReset}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-600 font-semibold cursor-pointer"
            >
              <RotateCcw size={14} />
              Hoàn tác
            </button>
          )}
          <button
            type="submit"
            disabled={busy}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-orange-500 hover:bg-orange-600 disabled:opacity-60 text-white font-semibold shadow-xs cursor-pointer"
          >
            <Save size={14} />
            {busy ? "Đang cập nhật lịch..." : "Lưu & Tự tính lại ngày"}
          </button>
        </div>
      </div>

      {/* 1. Thông tin lớp */}
      <section className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-xs space-y-4 text-xs">
        <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
          <School size={16} className="text-orange-500 shrink-0" />
          <h3 className="font-bold text-slate-800 uppercase tracking-wide text-[11.5px]">
            1. Thông tin lớp (tự điền khi xuất Word)
          </h3>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block font-semibold text-slate-600 mb-1.5">Tên trường</label>
            <input
              type="text"
              value={pDraft.schoolName}
              onChange={(e) => updateProfile({ schoolName: e.target.value })}
              placeholder="Trường Mầm non..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:border-orange-400 outline-none text-slate-800"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-600 mb-1.5">Tên lớp</label>
            <input
              type="text"
              value={pDraft.className}
              onChange={(e) => updateProfile({ className: e.target.value })}
              placeholder="Lớp 5-6 tuổi A1"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:border-orange-400 outline-none text-slate-800"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-600 mb-1.5">Giáo viên</label>
            <input
              type="text"
              value={pDraft.teacherName}
              onChange={(e) => updateProfile({ teacherName: e.target.value })}
              placeholder="Họ và tên giáo viên chủ nhiệm"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:border-orange-400 outline-none text-slate-800"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-600 mb-1.5">Kiểu sổ mặc định</label>
            <select
              value={pDraft.templateStyle}
              onChange={(e) =>
                updateProfile({ templateStyle: e.target.value as "mau_1" | "mau_2" })
              }
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:border-orange-400 outline-none bg-white text-slate-800"
            >
              <option value="mau_1">Mẫu 1 (Truyền thống)</option>
              <option value="mau_2">Mẫu 2 (Có BGH ký & Nhận xét cuối tuần)</option>
            </select>
          </div>
        </div>
      </section>

      {/* 2. Lịch năm học */}
      <section className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-xs space-y-4 text-xs">
        <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
          <CalendarDays size={16} className="text-orange-500 shrink-0" />
          <h3 className="font-bold text-slate-800 uppercase tracking-wide text-[11.5px]">
            2. Lịch năm học (Tự tính ngày T2–T6 từ Tuần 1)
          </h3>
        </div>

        {yDraft ? (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block font-semibold text-slate-600 mb-1.5">Năm học</label>
                <input
                  type="text"
                  value={yDraft.name}
                  onChange={(e) => {
                    const value = e.target.value;
                    updateYear({ name: value });
                    updateProfile({ schoolYear: value });
                  }}
                  placeholder="2026 - 2027"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:border-orange-400 outline-none text-slate-800"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-600 mb-1.5">Thứ Hai Tuần 1</label>
                <input
                  type="date"
                  value={yDraft.startDate}
                  onChange={(e) => updateYear({ startDate: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:border-orange-400 outline-none text-slate-800"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-600 mb-1.5">Tổng số tuần</label>
                <input
                  type="number"
                  min={1}
                  max={42}
                  value={yDraft.totalWeeks}
                  onChange={(e) => updateYear({ totalWeeks: Number(e.target.value) || 35 })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:border-orange-400 outline-none text-slate-800"
                />
              </div>
            </div>

            <div className="space-y-2.5 pt-2">
              <label className="block font-semibold text-slate-600">
                Các tuần nghỉ (hệ thống tự nhảy qua, ví dụ nghỉ Tết Nguyên Đán)
              </label>

              {yDraft.breakWeeks.length === 0 ? (
                <div className="px-3.5 py-3 rounded-xl border border-dashed border-slate-200 text-slate-400">
                  Chưa có tuần nghỉ nào. Thêm ngày Thứ Hai bắt đầu tuần nghỉ bên dưới để hệ thống
                  tự động bỏ qua khi xếp lịch 35 tuần.
                </div>
              ) : (
                <div className="space-y-2">
                  {yDraft.breakWeeks.map((bw, idx) => (
                    <div
                      key={`${bw.startDate}-${idx}`}
                      className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-amber-50/70 border border-amber-200/80"
                    >
                      <span className="text-slate-700">
                        <strong className="text-slate-900">
                          {formatShortVnDate(bw.startDate) || bw.startDate}
                        </strong>{" "}
                        — {bw.label}
                      </span>
                      <button
                        type="button"
                        onClick={() => removeBreak(idx)}
                        title="Xóa tuần nghỉ này"
                        className="p-1 rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-600 transition cursor-pointer"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <div className="flex flex-wrap sm:flex-nowrap gap-2 pt-1">
                <input
                  type="date"
                  value={newBreakDate}
                  onChange={(e) => setNewBreakDate(e.target.value)}
                  className="px-3 py-2 rounded-xl border border-slate-200 focus:border-orange-400 outline-none bg-white"
                />
                <input
                  type="text"
                  value={newBreakLabel}
                  onChange={(e) => setNewBreakLabel(e.target.value)}
                  placeholder="Tên tuần nghỉ..."
                  className="flex-1 min-w-[180px] px-3 py-2 rounded-xl border border-slate-200 focus:border-orange-400 outline-none"
                />
                <button
                  type="button"
                  onClick={addBreak}
                  disabled={!newBreakDate}
                  className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 disabled:opacity-50 text-slate-700 font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus size={14} />
                  Thêm tuần nghỉ
                </button>
              </div>
            </div>
          </>
        ) : (
          <div className="px-4 py-4 rounded-xl border border-dashed border-slate-200 bg-slate-50/60 text-slate-500">
            Chưa khởi tạo lịch năm học 35 tuần. Cô hãy vào mục <strong>Sổ giáo án</strong> để khởi
            tạo khung năm học chuẩn trước, sau đó có thể chỉnh ngày bắt đầu và các tuần nghỉ tại
            đây.
          </div>
        )}
      </section>

      {/* Thanh lưu ở cuối trang (tiện thao tác trên điện thoại) */}
      <div className="flex flex-wrap items-center justify-end gap-2 text-xs">
        {dirty && (
          <button
            type="button"
            disabled={busy}
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 font-semibold cursor-pointer"
          >
            <RotateCcw size={14} />
            Hoàn tác
          </button>
        )}
        <button
          type="submit"
          disabled={busy}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-orange-500 hover:bg-orange-600 disabled:opacity-60 text-white font-semibold shadow-xs cursor-pointer"
        >
          <Save size={14} />
          {busy ? "Đang cập nhật lịch..." : "Lưu & Tự tính lại ngày"}
        </button>
      </div>
    </form>
  );
};
