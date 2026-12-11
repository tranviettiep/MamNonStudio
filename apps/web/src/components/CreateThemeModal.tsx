import React, { useState } from "react";
import { X } from "lucide-react";
import type { ThemeColorToken, ThemeIconKey } from "@mamnonstudio/shared";
import { THEME_COLOR_STYLES } from "../lib/themeStyles";

interface CreateThemeModalProps {
  defaultScheduled: boolean;
  onClose: () => void;
  onSubmit: (data: {
    themeName: string;
    weekCount: number;
    colorToken: ThemeColorToken;
    iconKey: ThemeIconKey;
    scheduled: boolean;
  }) => Promise<void>;
}

const COLOR_OPTIONS: ThemeColorToken[] = [
  "orange",
  "sky",
  "pink",
  "violet",
  "emerald",
  "red",
  "green",
  "amber",
  "cyan",
  "rose",
  "teal",
];

const ICON_OPTIONS: Array<{ key: ThemeIconKey; label: string }> = [
  { key: "school", label: "Trường lớp" },
  { key: "child", label: "Bản thân" },
  { key: "home", label: "Gia đình" },
  { key: "briefcase", label: "Nghề nghiệp" },
  { key: "paw", label: "Động vật" },
  { key: "sparkles", label: "Lễ hội / Tết" },
  { key: "trees", label: "Thực vật" },
  { key: "traffic", label: "Giao thông" },
  { key: "droplet", label: "Nước / Tự nhiên" },
  { key: "flower", label: "Quê hương" },
  { key: "backpack", label: "Tiểu học" },
  { key: "book", label: "Chuyên đề khác" },
];

export const CreateThemeModal: React.FC<CreateThemeModalProps> = ({
  defaultScheduled,
  onClose,
  onSubmit,
}) => {
  const [themeName, setThemeName] = useState("");
  const [weekCount, setWeekCount] = useState(3);
  const [colorToken, setColorToken] = useState<ThemeColorToken>("orange");
  const [iconKey, setIconKey] = useState<ThemeIconKey>("book");
  const [scheduled, setScheduled] = useState(defaultScheduled);
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!themeName.trim()) return;
    setBusy(true);
    try {
      await onSubmit({
        themeName: themeName.trim(),
        weekCount,
        colorToken,
        iconKey,
        scheduled,
      });
      onClose();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-xl border border-slate-200 overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-800">
            {scheduled ? "Thêm chủ đề vào năm học" : "Soạn trước chủ đề (Chưa xếp lịch)"}
          </h3>
          <button type="button" onClick={onClose} className="p-1 rounded-lg hover:bg-slate-100 cursor-pointer">
            <X size={16} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4 text-xs">
          <div>
            <label className="block font-semibold text-slate-600 mb-1">Tên chủ đề</label>
            <input
              type="text"
              required
              autoFocus
              value={themeName}
              onChange={(e) => setThemeName(e.target.value)}
              placeholder="Ví dụ: Khám phá STEAM mùa hè"
              className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 focus:border-orange-400 outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-600 mb-1">Số tuần dự kiến</label>
              <input
                type="number"
                min={1}
                max={12}
                value={weekCount}
                onChange={(e) => setWeekCount(Number(e.target.value) || 1)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 outline-none"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-600 mb-1">Biểu tượng</label>
              <select
                value={iconKey}
                onChange={(e) => setIconKey(e.target.value as ThemeIconKey)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white outline-none"
              >
                {ICON_OPTIONS.map((opt) => (
                  <option key={opt.key} value={opt.key}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block font-semibold text-slate-600 mb-1.5">Màu thẻ chủ đề</label>
            <div className="flex flex-wrap gap-2">
              {COLOR_OPTIONS.map((color) => (
                <button
                  key={color}
                  type="button"
                  onClick={() => setColorToken(color)}
                  className={`w-7 h-7 rounded-full ${THEME_COLOR_STYLES[color].badgeBg} transition cursor-pointer ${
                    colorToken === color ? "ring-2 ring-offset-2 ring-slate-700 scale-110" : "opacity-75 hover:opacity-100"
                  }`}
                />
              ))}
            </div>
          </div>

          <label className="flex items-center gap-2 p-3 rounded-xl bg-slate-50 border border-slate-200/80 cursor-pointer">
            <input
              type="checkbox"
              checked={scheduled}
              onChange={(e) => setScheduled(e.target.checked)}
            />
            <span className="text-slate-700 font-medium">
              Gắn ngay vào dòng thời gian 35 tuần năm học (bỏ chọn để lưu vào kho soạn trước)
            </span>
          </label>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 font-semibold hover:bg-slate-50 cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={busy}
              className="px-4 py-2 rounded-xl bg-orange-500 hover:bg-orange-600 text-white font-semibold cursor-pointer"
            >
              {busy ? "Đang tạo..." : "Tạo chủ đề"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
