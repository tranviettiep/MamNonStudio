import React, { useState } from "react";
import {
  CheckCircle2,
  Download,
  Laptop,
  MoreVertical,
  PlusSquare,
  Share,
  Smartphone,
  X,
} from "lucide-react";
import { platformLabelVi, studioPwa, type DevicePlatform, type PwaState } from "../lib/pwa";

interface InstallPwaModalProps {
  pwaState: PwaState;
  onClose: () => void;
  onInstalled?: () => void;
}

type GuideTab = "desktop" | "android" | "ios";

function defaultGuideTab(platform: DevicePlatform): GuideTab {
  if (platform === "ios") return "ios";
  if (platform === "android") return "android";
  return "desktop";
}

export const InstallPwaModal: React.FC<InstallPwaModalProps> = ({
  pwaState,
  onClose,
  onInstalled,
}) => {
  const [guideTab, setGuideTab] = useState<GuideTab>(() => defaultGuideTab(pwaState.platform));
  const [installing, setInstalling] = useState(false);

  const handleNativeInstall = async () => {
    setInstalling(true);
    try {
      const outcome = await studioPwa.promptNativeInstall();
      if (outcome === "accepted") {
        onInstalled?.();
        onClose();
      }
    } finally {
      setInstalling(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="w-full sm:max-w-lg bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl border border-slate-200 overflow-hidden max-h-[90dvh] flex flex-col">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <img
              src="./icons/icon-192.png"
              alt="MamNonStudio"
              className="w-10 h-10 rounded-2xl shadow-xs"
            />
            <div>
              <h3 className="text-sm font-bold text-slate-900">Cài đặt App MamNonStudio</h3>
              <p className="text-[11.5px] text-slate-500">
                Thiết bị hiện tại: <strong>{platformLabelVi(pwaState.platform)}</strong>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl hover:bg-slate-100 text-slate-500 cursor-pointer"
            aria-label="Đóng"
          >
            <X size={18} />
          </button>
        </div>

        <div className="p-5 space-y-4 overflow-y-auto text-xs">
          {pwaState.isStandalone ? (
            <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 flex items-center gap-3">
              <CheckCircle2 size={20} className="shrink-0 text-emerald-600" />
              <div>
                <div className="font-bold">Ứng dụng đã được cài đặt!</div>
                <div className="text-[11.5px] mt-0.5">
                  Cô đang mở MamNonStudio ở chế độ ứng dụng độc lập toàn màn hình.
                </div>
              </div>
            </div>
          ) : pwaState.canNativeInstall ? (
            <div className="p-4 rounded-2xl bg-gradient-to-br from-orange-50 to-amber-50 border-2 border-orange-200 space-y-3">
              <div className="text-slate-800 font-semibold leading-relaxed">
                Thiết bị của cô hỗ trợ cài đặt trực tiếp 1 chạm lên màn hình chính (như app thật, mở nhanh không cần gõ lại địa chỉ web).
              </div>
              <button
                type="button"
                disabled={installing}
                onClick={() => void handleNativeInstall()}
                className="w-full py-2.5 rounded-xl bg-orange-500 hover:bg-orange-600 text-white font-bold text-sm inline-flex items-center justify-center gap-2 shadow-sm cursor-pointer"
              >
                <Download size={16} />
                {installing ? "Đang mở hộp thoại cài đặt..." : "Cài đặt MamNonStudio ngay"}
              </button>
            </div>
          ) : null}

          {/* Tab chọn hệ điều hành */}
          <div className="space-y-3">
            <div className="font-bold text-slate-700">Hướng dẫn cài trên từng hệ điều hành:</div>
            <div className="grid grid-cols-3 gap-1.5 bg-slate-100 p-1 rounded-xl">
              {(
                [
                  ["desktop", "Windows / macOS", Laptop],
                  ["android", "Android", Smartphone],
                  ["ios", "iPhone / iPad", Smartphone],
                ] as const
              ).map(([id, label, Icon]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setGuideTab(id)}
                  className={`py-2 px-2 rounded-lg font-semibold inline-flex items-center justify-center gap-1.5 transition cursor-pointer ${
                    guideTab === id
                      ? "bg-white text-orange-700 shadow-xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  <Icon size={13} />
                  <span>{label}</span>
                </button>
              ))}
            </div>

            {guideTab === "desktop" && (
              <ol className="space-y-2.5 p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80 text-slate-700 leading-relaxed">
                <li className="flex items-start gap-2">
                  <span className="w-5 h-5 rounded-full bg-orange-500 text-white font-bold flex items-center justify-center shrink-0 text-[11px]">
                    1
                  </span>
                  <span>
                    Trên <strong>Chrome / Edge (Windows & macOS)</strong>: bấm biểu tượng{" "}
                    <Download size={13} className="inline text-orange-600" /> <strong>Cài đặt ứng dụng</strong> ở góc phải thanh địa chỉ web (hoặc Menu <strong>⋮ → Truyền, lưu và chia sẻ → Cài đặt MamNonStudio</strong>).
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="w-5 h-5 rounded-full bg-orange-500 text-white font-bold flex items-center justify-center shrink-0 text-[11px]">
                    2
                  </span>
                  <span>
                    Trên <strong>Safari (macOS Sonoma trở lên)</strong>: chọn menu trên cùng{" "}
                    <strong>Tệp (File) → Thêm vào Dock (Add to Dock)</strong>.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="w-5 h-5 rounded-full bg-orange-500 text-white font-bold flex items-center justify-center shrink-0 text-[11px]">
                    3
                  </span>
                  <span>
                    Biểu tượng <strong>MamNonStudio</strong> sẽ xuất hiện trên Desktop / Dock để cô mở thẳng chiếu lên Tivi lớp học.
                  </span>
                </li>
              </ol>
            )}

            {guideTab === "android" && (
              <ol className="space-y-2.5 p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80 text-slate-700 leading-relaxed">
                <li className="flex items-start gap-2">
                  <span className="w-5 h-5 rounded-full bg-orange-500 text-white font-bold flex items-center justify-center shrink-0 text-[11px]">
                    1
                  </span>
                  <span>Mở đường dẫn bằng trình duyệt <strong>Google Chrome</strong> hoặc <strong>Samsung Internet</strong>.</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="w-5 h-5 rounded-full bg-orange-500 text-white font-bold flex items-center justify-center shrink-0 text-[11px]">
                    2
                  </span>
                  <span>
                    Bấm nút menu <MoreVertical size={13} className="inline" /> ở góc trên bên phải → chọn{" "}
                    <strong>Cài đặt ứng dụng</strong> (hoặc <strong>Thêm vào màn hình chính</strong>).
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="w-5 h-5 rounded-full bg-orange-500 text-white font-bold flex items-center justify-center shrink-0 text-[11px]">
                    3
                  </span>
                  <span>Bấm <strong>Cài đặt</strong> — biểu tượng MamNonStudio sẽ nằm trên màn hình điện thoại như app gốc.</span>
                </li>
              </ol>
            )}

            {guideTab === "ios" && (
              <ol className="space-y-2.5 p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80 text-slate-700 leading-relaxed">
                <li className="flex items-start gap-2">
                  <span className="w-5 h-5 rounded-full bg-orange-500 text-white font-bold flex items-center justify-center shrink-0 text-[11px]">
                    1
                  </span>
                  <span>
                    Mở ứng dụng bằng trình duyệt <strong>Safari</strong> trên iPhone hoặc iPad.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="w-5 h-5 rounded-full bg-orange-500 text-white font-bold flex items-center justify-center shrink-0 text-[11px]">
                    2
                  </span>
                  <span>
                    Chạm nút <strong>Chia sẻ</strong> <Share size={13} className="inline text-sky-600" /> ở thanh dưới cùng (iPhone) hoặc góc trên bên phải (iPad).
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="w-5 h-5 rounded-full bg-orange-500 text-white font-bold flex items-center justify-center shrink-0 text-[11px]">
                    3
                  </span>
                  <span>
                    Vuốt lên chọn <PlusSquare size={13} className="inline text-slate-700" />{" "}
                    <strong>Thêm vào MH chính (Add to Home Screen)</strong> → bấm <strong>Thêm</strong>.
                  </span>
                </li>
              </ol>
            )}
          </div>
        </div>

        <div className="px-5 py-3 border-t border-slate-100 bg-slate-50/70 flex justify-end pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer"
          >
            Đã hiểu
          </button>
        </div>
      </div>
    </div>
  );
};
