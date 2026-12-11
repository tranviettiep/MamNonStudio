import React, { useState } from "react";
import { Plus, Trash2, X } from "lucide-react";
import type { BreakWeek, ClassProfile, SchoolYear } from "@mamnonstudio/shared";

interface SchoolYearModalProps {
  profile: ClassProfile;
  schoolYear: SchoolYear | null;
  onClose: () => void;
  onSave: (profile: ClassProfile, schoolYear: SchoolYear | null) => Promise<void>;
}

export const SchoolYearModal: React.FC<SchoolYearModalProps> = ({
  profile,
  schoolYear,
  onClose,
  onSave,
}) => {
  const [pDraft, setPDraft] = useState<ClassProfile>(profile);
  const [yDraft, setYDraft] = useState<SchoolYear | null>(schoolYear);
  const [newBreakDate, setNewBreakDate] = useState("");
  const [newBreakLabel, setNewBreakLabel] = useState("Nghỉ Tết Nguyên Đán");
  const [busy, setBusy] = useState(false);

  const addBreak = () => {
    if (!yDraft || !newBreakDate) return;
    const next: BreakWeek = { startDate: newBreakDate, label: newBreakLabel.trim() || "Tuần nghỉ" };
    setYDraft({ ...yDraft, breakWeeks: [...yDraft.breakWeeks, next] });
    setNewBreakDate("");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await onSave(pDraft, yDraft);
      onClose();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-lg bg-white rounded-2xl shadow-xl border border-slate-200 overflow-hidden max-h-[90vh] flex flex-col">
        <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-800">Thông tin Lớp & Lịch Năm học 35 tuần</h3>
          <button type="button" onClick={onClose} className="p-1 rounded-lg hover:bg-slate-100 cursor-pointer">
            <X size={16} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-5 overflow-y-auto text-xs">
          <div className="space-y-3">
            <div className="font-bold text-slate-700 uppercase tracking-wide text-[11px]">
              1. Thông tin lớp (tự điền khi xuất Word)
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-slate-500 mb-1">Tên trường</label>
                <input
                  type="text"
                  value={pDraft.schoolName}
                  onChange={(e) => setPDraft({ ...pDraft, schoolName: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-500 mb-1">Tên lớp</label>
                <input
                  type="text"
                  value={pDraft.className}
                  onChange={(e) => setPDraft({ ...pDraft, className: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-500 mb-1">Giáo viên</label>
                <input
                  type="text"
                  value={pDraft.teacherName}
                  onChange={(e) => setPDraft({ ...pDraft, teacherName: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-500 mb-1">Kiểu sổ mặc định</label>
                <select
                  value={pDraft.templateStyle}
                  onChange={(e) =>
                    setPDraft({ ...pDraft, templateStyle: e.target.value as "mau_1" | "mau_2" })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                >
                  <option value="mau_1">Mẫu 1 (Truyền thống)</option>
                  <option value="mau_2">Mẫu 2 (Có BGH ký & Nhận xét cuối tuần)</option>
                </select>
              </div>
            </div>
          </div>

          {yDraft && (
            <div className="space-y-3 pt-3 border-t border-slate-100">
              <div className="font-bold text-slate-700 uppercase tracking-wide text-[11px]">
                2. Lịch năm học (Tự tính ngày T2–T6 từ Tuần 1)
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-slate-500 mb-1">Năm học</label>
                  <input
                    type="text"
                    value={yDraft.name}
                    onChange={(e) => {
                      setYDraft({ ...yDraft, name: e.target.value });
                      setPDraft({ ...pDraft, schoolYear: e.target.value });
                    }}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-500 mb-1">Thứ Hai Tuần 1</label>
                  <input
                    type="date"
                    value={yDraft.startDate}
                    onChange={(e) => setYDraft({ ...yDraft, startDate: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-500 mb-1">Tổng số tuần</label>
                  <input
                    type="number"
                    min={1}
                    max={42}
                    value={yDraft.totalWeeks}
                    onChange={(e) => setYDraft({ ...yDraft, totalWeeks: Number(e.target.value) || 35 })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <label className="block font-semibold text-slate-500">
                  Các tuần nghỉ (hệ thống tự nhảy qua, ví dụ nghỉ Tết Nguyên Đán)
                </label>
                {yDraft.breakWeeks.map((bw, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-amber-50/70 border border-amber-200/70"
                  >
                    <span>
                      <strong>{bw.startDate}</strong> — {bw.label}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setYDraft({
                          ...yDraft,
                          breakWeeks: yDraft.breakWeeks.filter((_, i) => i !== idx),
                        })
                      }
                      className="text-slate-400 hover:text-red-600 cursor-pointer"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                ))}
                <div className="flex gap-2">
                  <input
                    type="date"
                    value={newBreakDate}
                    onChange={(e) => setNewBreakDate(e.target.value)}
                    className="px-2.5 py-1.5 rounded-xl border border-slate-200"
                  />
                  <input
                    type="text"
                    value={newBreakLabel}
                    onChange={(e) => setNewBreakLabel(e.target.value)}
                    placeholder="Tên tuần nghỉ..."
                    className="flex-1 px-2.5 py-1.5 rounded-xl border border-slate-200"
                  />
                  <button
                    type="button"
                    onClick={addBreak}
                    className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 font-semibold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Plus size={13} />
                    Thêm
                  </button>
                </div>
              </div>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 font-semibold cursor-pointer"
            >
              Đóng
            </button>
            <button
              type="submit"
              disabled={busy}
              className="px-4 py-2 rounded-xl bg-orange-500 hover:bg-orange-600 text-white font-semibold cursor-pointer"
            >
              {busy ? "Đang cập nhật lịch..." : "Lưu & Tự tính lại ngày"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
