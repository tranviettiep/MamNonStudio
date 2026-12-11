import React, { useRef, useState } from "react";
import { Code2, Download, Printer, Save, X } from "lucide-react";
import { sanitizeVietnameseFileName, type TeachingAsset } from "@mamnonstudio/shared";
import { downloadBlob } from "../lib/download";

interface WorksheetViewerModalProps {
  asset: TeachingAsset;
  onClose: () => void;
  onSaveHtml?: (assetId: string, html: string) => Promise<void>;
}

export const WorksheetViewerModal: React.FC<WorksheetViewerModalProps> = ({
  asset,
  onClose,
  onSaveHtml,
}) => {
  const [html, setHtml] = useState(String(asset.payload.html ?? ""));
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const iframeRef = useRef<HTMLIFrameElement>(null);

  const handlePrint = () => {
    iframeRef.current?.contentWindow?.focus();
    iframeRef.current?.contentWindow?.print();
  };

  const handleDownloadOffline = () => {
    const blob = new Blob([html], { type: "text/html;charset=utf-8" });
    downloadBlob(blob, `PhieuBaiTap_${sanitizeVietnameseFileName(asset.title)}.html`);
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-4xl h-[90vh] bg-white rounded-2xl shadow-2xl border border-slate-200 flex flex-col overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between gap-3">
          <div className="text-sm font-bold text-slate-900 truncate">{asset.title}</div>
          <div className="flex items-center gap-2 text-xs">
            {onSaveHtml && (
              <button
                type="button"
                onClick={() => setEditing((v) => !v)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 font-semibold cursor-pointer"
              >
                <Code2 size={14} />
                {editing ? "Xem bản in" : "Sửa phiếu"}
              </button>
            )}
            <button
              type="button"
              onClick={handleDownloadOffline}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 font-semibold cursor-pointer"
            >
              <Download size={14} />
              Tải HTML
            </button>
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-orange-500 hover:bg-orange-600 text-white font-semibold cursor-pointer"
            >
              <Printer size={14} />
              In / Lưu PDF A4
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg hover:bg-slate-100 cursor-pointer"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {editing ? (
          <div className="flex-1 flex flex-col p-4 gap-3 bg-slate-50">
            <textarea
              value={html}
              onChange={(e) => setHtml(e.target.value)}
              className="flex-1 w-full p-3 rounded-xl bg-white border border-slate-200 font-mono text-xs outline-none resize-none"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditing(false)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={async () => {
                  if (!onSaveHtml) return;
                  setSaving(true);
                  try {
                    await onSaveHtml(asset.id, html);
                    setEditing(false);
                  } finally {
                    setSaving(false);
                  }
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-xs font-semibold cursor-pointer"
              >
                <Save size={14} />
                {saving ? "Đang lưu..." : "Lưu phiếu bài tập"}
              </button>
            </div>
          </div>
        ) : (
          <iframe
            ref={iframeRef}
            title={asset.title}
            srcDoc={html}
            sandbox="allow-scripts allow-modals allow-same-origin"
            className="flex-1 w-full border-0 bg-slate-100"
          />
        )}
      </div>
    </div>
  );
};
