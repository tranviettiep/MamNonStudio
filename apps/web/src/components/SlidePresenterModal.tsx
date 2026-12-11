import React, { useRef, useState } from "react";
import { Code2, Download, Maximize2, Save, X } from "lucide-react";
import { sanitizeVietnameseFileName, type TeachingAsset } from "@mamnonstudio/shared";
import { downloadBlob } from "../lib/download";

interface SlidePresenterModalProps {
  asset: TeachingAsset;
  onClose: () => void;
  onSaveHtml?: (assetId: string, html: string) => Promise<void>;
}

export const SlidePresenterModal: React.FC<SlidePresenterModalProps> = ({
  asset,
  onClose,
  onSaveHtml,
}) => {
  const initialHtml = String(asset.payload.html ?? "");
  const [html, setHtml] = useState(initialHtml);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const handleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await containerRef.current?.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // Ignore browser fullscreen denial
    }
  };

  const handleDownloadOffline = () => {
    const blob = new Blob([html], { type: "text/html;charset=utf-8" });
    downloadBlob(blob, `Slide_${sanitizeVietnameseFileName(asset.title)}.html`);
  };

  const handleSave = async () => {
    if (!onSaveHtml) return;
    setSaving(true);
    try {
      await onSaveHtml(asset.id, html);
      setEditing(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div ref={containerRef} className="fixed inset-0 z-50 bg-slate-950 flex flex-col">
      <div className="h-12 px-4 bg-slate-900 border-b border-slate-800 flex items-center justify-between gap-3 text-white shrink-0">
        <div className="text-sm font-bold truncate">{asset.title}</div>
        <div className="flex items-center gap-2 text-xs">
          {onSaveHtml && (
            <button
              type="button"
              onClick={() => setEditing((v) => !v)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 cursor-pointer"
            >
              <Code2 size={14} />
              {editing ? "Xem trình chiếu" : "Sửa slide"}
            </button>
          )}
          <button
            type="button"
            onClick={handleDownloadOffline}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 cursor-pointer"
          >
            <Download size={14} />
            Tải Offline (.html)
          </button>
          <button
            type="button"
            onClick={() => void handleFullscreen()}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-orange-500 hover:bg-orange-600 font-semibold cursor-pointer"
          >
            <Maximize2 size={14} />
            Toàn màn hình Tivi
          </button>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-slate-800 cursor-pointer"
            title="Đóng"
          >
            <X size={16} />
          </button>
        </div>
      </div>

      {editing ? (
        <div className="flex-1 flex flex-col p-4 bg-slate-900 gap-3">
          <textarea
            value={html}
            onChange={(e) => setHtml(e.target.value)}
            className="flex-1 w-full p-4 rounded-xl bg-slate-950 text-emerald-300 font-mono text-xs border border-slate-700 outline-none resize-none"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setEditing(false)}
              className="px-4 py-2 rounded-xl bg-slate-800 text-slate-200 text-xs font-semibold cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSave()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-xs font-semibold cursor-pointer"
            >
              <Save size={14} />
              {saving ? "Đang lưu..." : "Lưu Slide"}
            </button>
          </div>
        </div>
      ) : (
        <iframe
          title={asset.title}
          srcDoc={html}
          sandbox="allow-scripts"
          className="flex-1 w-full h-full border-0 bg-white"
        />
      )}
    </div>
  );
};
