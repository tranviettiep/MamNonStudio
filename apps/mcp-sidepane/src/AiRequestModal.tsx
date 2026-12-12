import React, { useEffect, useState } from "react";
import { Loader2, Send, Sparkles, X } from "lucide-react";
import type { AiRequestMode } from "@mamnonstudio/shared";

export interface SidePaneAiDraft {
  mode: AiRequestMode;
  title: string;
  contextLabel: string;
  targets: {
    themeId?: string;
    weekId?: string;
    dayId?: string;
    lessonId?: string;
  };
  payload: Record<string, unknown>;
  buildPrompt: (instruction: string) => string;
}

interface AiRequestModalProps {
  draft: SidePaneAiDraft;
  onClose: () => void;
  onConfirm: (instruction: string) => Promise<void>;
}

const MODE_TITLES: Record<AiRequestMode, string> = {
  create_theme: "Nhờ AI soạn Kế hoạch chủ đề",
  create_week: "Nhờ AI soạn Kế hoạch tuần",
  create_lesson: "Nhờ AI soạn Giáo án chi tiết",
  revise_lesson: "Nhờ AI nâng cấp / sửa Giáo án",
  create_game: "Nhờ AI sinh Trò chơi 12 chặng",
  create_slide: "Nhờ AI sinh Slide 16:9 trình chiếu Tivi",
  create_worksheet: "Nhờ AI sinh Phiếu bài tập A4",
  audit_file: "Nhờ AI kiểm duyệt hồ sơ",
};

const QUICK_PRESETS: Record<AiRequestMode, string[]> = {
  create_theme: [
    "Đủ 5 lĩnh vực gắn mã MT/CS",
    "Lồng ghép ngày lễ trong chủ đề",
    "Tăng hoạt động trải nghiệm",
  ],
  create_week: [
    "Đánh mã Chơi ngoài trời ND1–ND5",
    "Đủ 5 góc chơi bám sát chủ đề nhánh",
    "Bổ sung kỹ năng sống buổi chiều",
  ],
  create_lesson: [
    "Bảng 4 cột dự giờ",
    "Soạn theo STEAM 5E",
    "Soạn theo EDP 5 bước",
    "Thêm tình huống sư phạm",
    "Rút gọn 25 phút",
  ],
  revise_lesson: [
    "Bảng 4 cột dự giờ",
    "Chuyển sang STEAM 5E",
    "Bổ sung câu hỏi gợi mở cho trẻ nhút nhát",
    "Thêm trò chơi củng cố vui nhộn",
  ],
  create_game: [
    "10 câu hỏi nghiêng đầu bám sát bài",
    "Độ khó vừa sức 5–6 tuổi",
    "Lời dẫn vui nhộn, cổ vũ trẻ",
  ],
  create_slide: [
    "Thêm trò chơi tương tác trên Tivi",
    "Chữ to rõ, nhiều hình minh họa",
    "8–10 trang gọn đẹp",
  ],
  create_worksheet: [
    "Kèm khung tô màu & nối hình",
    "Đếm số & khoanh tròn",
    "Bố cục thoáng đẹp chuẩn in A4",
  ],
  audit_file: ["Soát sót chủ đề cũ", "Kiểm tra đủ mục tiêu & tiến trình"],
};

export const AiRequestModal: React.FC<AiRequestModalProps> = ({
  draft,
  onClose,
  onConfirm,
}) => {
  const [instruction, setInstruction] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !submitting) onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose, submitting]);

  const presets = QUICK_PRESETS[draft.mode] ?? [];

  const togglePreset = (chip: string) => {
    setInstruction((prev) => {
      const parts = prev
        .split(";")
        .map((s) => s.trim())
        .filter(Boolean);
      if (parts.includes(chip)) {
        return parts.filter((p) => p !== chip).join("; ");
      }
      return [...parts, chip].join("; ");
    });
  };

  const handleSubmit = async () => {
    if (submitting) return;
    setSubmitting(true);
    try {
      await onConfirm(instruction.trim());
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-[2px] flex items-center justify-center p-3"
      onClick={() => {
        if (!submitting) onClose();
      }}
    >
      <div
        className="w-full max-w-md max-h-[92vh] flex flex-col rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-4 py-3.5 bg-gradient-to-r from-violet-50 to-orange-50/60 border-b border-slate-200/80 flex items-center justify-between gap-2.5 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-violet-600 text-white flex items-center justify-center shrink-0">
              <Sparkles size={15} />
            </div>
            <div className="min-w-0">
              <h3 className="text-[13px] font-bold text-slate-900 truncate">
                {MODE_TITLES[draft.mode] || "Gửi yêu cầu sang AI"}
              </h3>
              <p className="text-[11px] text-slate-500 truncate">
                Soạn theo Bộ Mẫu Chuẩn Tổng Hợp (5–6 tuổi)
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-white/80 cursor-pointer shrink-0"
            title="Đóng"
          >
            <X size={16} />
          </button>
        </div>

        <div className="p-4 space-y-3.5 text-xs overflow-y-auto">
          <div className="rounded-xl bg-slate-50 border border-slate-200/80 px-3 py-2.5 space-y-0.5">
            <div className="text-[10.5px] font-semibold text-slate-400 uppercase">
              Nội dung đang chọn
            </div>
            <div className="text-[13px] font-bold text-slate-800">{draft.title}</div>
            {draft.contextLabel && (
              <div className="text-[11px] text-slate-500">{draft.contextLabel}</div>
            )}
          </div>

          {presets.length > 0 && (
            <div className="space-y-1.5">
              <div className="font-semibold text-slate-600">Gợi ý nhanh (bấm để chọn):</div>
              <div className="flex flex-wrap gap-1.5">
                {presets.map((chip) => {
                  const active = instruction
                    .split(";")
                    .map((s) => s.trim())
                    .includes(chip);
                  return (
                    <button
                      key={chip}
                      type="button"
                      disabled={submitting}
                      onClick={() => togglePreset(chip)}
                      className={`px-2.5 py-1 rounded-lg border text-[11px] font-medium transition cursor-pointer ${
                        active
                          ? "bg-violet-600 text-white border-violet-600"
                          : "bg-white text-slate-600 border-slate-200 hover:border-violet-300 hover:text-violet-700"
                      }`}
                    >
                      {active ? "✓ " : "+ "}
                      {chip}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="space-y-1.5">
            <label className="block font-semibold text-slate-600">
              Yêu cầu soạn hoặc chỉnh sửa thêm{" "}
              <span className="font-normal text-slate-400">(không bắt buộc)</span>
            </label>
            <textarea
              rows={3}
              autoFocus
              value={instruction}
              onChange={(e) => setInstruction(e.target.value)}
              onKeyDown={(e) => {
                if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
                  e.preventDefault();
                  void handleSubmit();
                }
              }}
              placeholder="Ví dụ: Đổi đề tài sang Vẽ trường mầm non, bổ sung trò chơi vận động nhẹ... Để trống để AI soạn ngay theo Bộ Mẫu Chuẩn Tổng Hợp."
              className="w-full p-2.5 rounded-xl border border-slate-200 focus:border-violet-400 outline-none text-xs text-slate-800 leading-relaxed resize-y min-h-[76px]"
            />
          </div>
        </div>

        <div className="px-4 py-3 bg-slate-50 border-t border-slate-200/80 flex items-center justify-between gap-2 shrink-0">
          <span className="text-[10.5px] text-slate-400 truncate">
            Mẹo: Ctrl + Enter để gửi nhanh
          </span>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={submitting}
              onClick={onClose}
              className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-slate-600 text-xs font-semibold cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={() => void handleSubmit()}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-violet-600 hover:bg-violet-700 disabled:opacity-60 text-white text-xs font-bold shadow-xs cursor-pointer"
            >
              {submitting ? <Loader2 size={13} className="animate-spin" /> : <Send size={12} />}
              {submitting ? "Đang gửi..." : "Gửi sang AI"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
