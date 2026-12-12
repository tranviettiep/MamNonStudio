import React, { useCallback, useEffect, useRef, useState } from "react";
import { useApp, useHostStyles } from "@modelcontextprotocol/ext-apps/react";
import {
  Bell,
  BookCheck,
  BookOpen,
  ChevronDown,
  ChevronRight,
  Clock,
  Download,
  ExternalLink,
  FileSpreadsheet,
  Gamepad2,
  Loader2,
  Presentation,
  RefreshCw,
  Send,
  Sparkles,
  Trash2,
} from "lucide-react";
import {
  dayOfWeekShortLabel,
  formatCompactVnDate,
  type AiRequest,
  type AiRequestMode,
} from "@mamnonstudio/shared";
import { AiRequestModal, type SidePaneAiDraft } from "./AiRequestModal";

interface CompactDay {
  id: string;
  dayOfWeek: number;
  date: string;
  isHoliday: boolean;
  eventLabel: string;
  domain: string;
  topic: string;
  lessonId?: string;
}

interface CompactWeek {
  id: string;
  themeId: string;
  branchName: string;
  weekNumber: number;
  weekInTheme: number;
  startDate: string;
  endDate: string;
  days: CompactDay[];
}

interface CompactTheme {
  id: string;
  themeName: string;
  weekCount: number;
  orderIndex: number | null;
  colorToken: string;
  startDate: string;
  endDate: string;
  weeks: CompactWeek[];
}

interface PluginUpdateInfo {
  currentVersion: string;
  currentCommit: string;
  latestVersion: string;
  latestCommit: string;
  hasUpdate: boolean;
  notes?: string;
  publishedAt?: string;
  sizeBytes?: number;
}

interface SidePaneState {
  configured: boolean;
  configError?: string;
  classLabel?: string;
  schoolYearName?: string;
  webAppUrl?: string;
  themes: CompactTheme[];
  pendingRequests: AiRequest[];
  updateInfo?: PluginUpdateInfo;
  justUpdated?: boolean;
  notice?: string;
}

type SelectedItem =
  | { kind: "theme"; theme: CompactTheme }
  | { kind: "week"; theme: CompactTheme; week: CompactWeek }
  | { kind: "day"; theme: CompactTheme; week: CompactWeek; day: CompactDay };

const BORDER_MAP: Record<string, string> = {
  orange: "border-orange-300 bg-orange-50/70",
  sky: "border-sky-300 bg-sky-50/70",
  pink: "border-pink-300 bg-pink-50/70",
  violet: "border-violet-300 bg-violet-50/70",
  emerald: "border-emerald-300 bg-emerald-50/70",
  red: "border-red-300 bg-red-50/70",
  green: "border-green-300 bg-green-50/70",
  amber: "border-amber-300 bg-amber-50/70",
  cyan: "border-cyan-300 bg-cyan-50/70",
  rose: "border-rose-300 bg-rose-50/70",
  teal: "border-teal-300 bg-teal-50/70",
  slate: "border-slate-300 bg-slate-50",
};

const BADGE_MAP: Record<string, string> = {
  orange: "bg-orange-500",
  sky: "bg-sky-500",
  pink: "bg-pink-500",
  violet: "bg-violet-500",
  emerald: "bg-emerald-500",
  red: "bg-red-500",
  green: "bg-green-600",
  amber: "bg-amber-500",
  cyan: "bg-cyan-500",
  rose: "bg-rose-500",
  teal: "bg-teal-500",
  slate: "bg-slate-500",
};

const MODE_LABELS: Record<AiRequestMode, string> = {
  create_theme: "Kế hoạch chủ đề",
  create_week: "Kế hoạch tuần",
  create_lesson: "Soạn giáo án",
  revise_lesson: "Nâng cấp giáo án",
  create_game: "Trò chơi",
  create_slide: "Slide 16:9",
  create_worksheet: "Phiếu bài tập",
  audit_file: "Kiểm duyệt",
};

function describeRequest(req: AiRequest): { title: string; subtitle: string } {
  const p = req.payload ?? {};
  const str = (key: string) => (typeof p[key] === "string" ? String(p[key]).trim() : "");
  const topic = str("topic");
  const branchName = str("branchName");
  const themeName = str("themeName");
  const domain = str("domain");
  const instruction = str("instruction");
  const weekNumber = typeof p.weekNumber === "number" ? p.weekNumber : null;
  const weekCount = typeof p.weekCount === "number" ? p.weekCount : null;

  let title = topic || branchName || themeName || MODE_LABELS[req.mode] || req.mode;
  if (req.mode === "create_theme" && themeName) {
    title = weekCount ? `${themeName} (${weekCount} tuần)` : themeName;
  } else if (req.mode === "create_week") {
    const wk = weekNumber ? `Tuần ${weekNumber}: ` : "";
    title = `${wk}${branchName || themeName || "Kế hoạch tuần"}`;
  }

  const meta = [domain, branchName && branchName !== title ? branchName : "", themeName && !title.includes(themeName) ? themeName : ""]
    .filter(Boolean)
    .join(" • ");
  const subtitle = instruction || meta;
  return { title, subtitle };
}

function formatRequestTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const hh = String(d.getHours()).padStart(2, "0");
  const mm = String(d.getMinutes()).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  const mo = String(d.getMonth() + 1).padStart(2, "0");
  return `${hh}:${mm} ${dd}/${mo}`;
}

function extractStructured<T>(result: unknown): T | null {
  if (!result || typeof result !== "object") return null;
  const r = result as { structuredContent?: T };
  return r.structuredContent ?? null;
}

export const SidePaneApp: React.FC = () => {
  const [state, setState] = useState<SidePaneState>({
    configured: true,
    themes: [],
    pendingRequests: [],
  });
  const [expandedThemes, setExpandedThemes] = useState<Record<string, boolean>>({});
  const [expandedWeeks, setExpandedWeeks] = useState<Record<string, boolean>>({});
  const [selected, setSelected] = useState<SelectedItem | null>(null);
  const [aiDraft, setAiDraft] = useState<SidePaneAiDraft | null>(null);
  const [busy, setBusy] = useState(false);
  const [updatingPlugin, setUpdatingPlugin] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const hydratedRef = useRef(false);

  const applyPayload = useCallback((payload: SidePaneState | null) => {
    if (!payload) return;
    setState(payload);
    if (payload.notice) setStatusMsg(payload.notice);
    setExpandedThemes((prev) => {
      if (Object.keys(prev).length > 0) return prev;
      const first = payload.themes.find((t) => t.orderIndex !== null);
      return first ? { [first.id]: true } : {};
    });
  }, []);

  const { app, isConnected } = useApp({
    appInfo: { name: "mamnonstudio-sidepane", version: "2.1.0" },
    capabilities: {},
    onAppCreated: (createdApp) => {
      createdApp.ontoolinput = () => setStatusMsg("Đang đồng bộ dữ liệu sổ tay...");
      createdApp.ontoolresult = (result) => {
        hydratedRef.current = true;
        setBusy(false);
        applyPayload(extractStructured<SidePaneState>(result));
      };
      createdApp.ontoolcancelled = () => {
        setBusy(false);
        setStatusMsg("Đã dừng tác vụ.");
      };
    },
  });

  useHostStyles(app, app?.getHostContext());

  const canSendMessage = Boolean(app?.getHostCapabilities()?.message);
  const canCallServer = Boolean(app?.getHostCapabilities()?.serverTools);

  const openWebApp = useCallback(async () => {
    const url = state.webAppUrl || "https://tranviettiep.github.io/MamNonStudio/";
    try {
      if (app && app.getHostCapabilities()?.openLinks) {
        await app.openLink({ url });
        return;
      }
    } catch {
      // Fallback to browser window.open below
    }
    window.open(url, "_blank", "noopener,noreferrer");
  }, [app, state.webAppUrl]);

  const refresh = useCallback(async () => {
    if (!app || !isConnected || !canCallServer) return;
    setBusy(true);
    try {
      const res = await app.callServerTool({ name: "app_get_tree", arguments: {} });
      applyPayload(extractStructured<SidePaneState>(res));
    } catch {
      setStatusMsg("Không tải được cây năm học từ máy chủ.");
    } finally {
      setBusy(false);
    }
  }, [app, isConnected, canCallServer, applyPayload]);

  const applyPluginUpdateNow = useCallback(async () => {
    if (!app || !isConnected || !canCallServer || updatingPlugin) return;
    setUpdatingPlugin(true);
    setStatusMsg("Đang tải và cài đặt bản cập nhật plugin...");
    try {
      const res = await app.callServerTool({ name: "app_apply_update", arguments: {} });
      const payload = extractStructured<SidePaneState>(res);
      if (payload) {
        applyPayload(payload);
      } else {
        setStatusMsg("Đã cập nhật plugin! Hãy đóng và mở lại Side Pane (hoặc Reload Antigravity).");
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Cập nhật chưa thành công, cô vui lòng thử lại.";
      setStatusMsg(msg);
    } finally {
      setUpdatingPlugin(false);
    }
  }, [app, isConnected, canCallServer, updatingPlugin, applyPayload]);

  useEffect(() => {
    if (isConnected && canCallServer && !hydratedRef.current) {
      void refresh();
    }
  }, [isConnected, canCallServer, refresh]);

  const sendToAssistant = async (
    mode: AiRequestMode,
    targets: { themeId?: string; weekId?: string; dayId?: string; lessonId?: string },
    promptText: string,
    payload: Record<string, unknown>,
  ) => {
    if (!app || !canCallServer) return;
    setBusy(true);
    setStatusMsg("Đang gửi Trợ lý thực hiện...");
    try {
      await app.callServerTool({
        name: "app_enqueue_request",
        arguments: { mode, ...targets, payload },
      });
      if (canSendMessage) {
        await app.sendMessage({
          role: "user",
          content: [{ type: "text", text: promptText }],
        });
        setStatusMsg("Đã gửi sang khung chat! Kết quả sẽ tự đồng bộ lên Web App.");
      } else {
        setStatusMsg("Đã lưu yêu cầu vào hàng đợi. Hãy mở ở Side Pane cạnh khung chat để chạy 1 chạm.");
      }
    } catch {
      setStatusMsg("Gửi yêu cầu chưa thành công, cô vui lòng thử lại.");
    } finally {
      setBusy(false);
    }
  };

  const openSelectedModal = () => {
    if (!selected) return;

    if (selected.kind === "day") {
      const hasLesson = Boolean(selected.day.lessonId);
      const mode: AiRequestMode = hasLesson ? "revise_lesson" : "create_lesson";
      const topic = selected.day.topic || selected.day.domain || "Hoạt động học";
      setAiDraft({
        mode,
        title: topic,
        contextLabel: `${selected.theme.themeName} — ${selected.week.branchName}${selected.day.date ? ` • ${selected.day.date}` : ""}`,
        targets: {
          themeId: selected.theme.id,
          weekId: selected.week.id,
          dayId: selected.day.id,
          lessonId: selected.day.lessonId,
        },
        payload: {
          themeName: selected.theme.themeName,
          branchName: selected.week.branchName,
          domain: selected.day.domain,
          topic,
          date: selected.day.date,
        },
        buildPrompt: (instruction) => {
          const extra = instruction ? ` Yêu cầu thêm: ${instruction}` : "";
          return hasLesson
            ? `Nâng cấp giáo án "${topic}" (${selected.theme.themeName} — ${selected.week.branchName}) trong MamNonStudio theo yêu cầu mới nhất.${extra}`
            : `Soạn giáo án chi tiết cho ngày ${dayOfWeekShortLabel(selected.day.dayOfWeek)} (${selected.day.date || "chưa gắn ngày"}), đề tài "${topic}" thuộc chủ đề "${selected.theme.themeName}" — nhánh "${selected.week.branchName}" rồi lưu lên Supabase.${extra}`;
        },
      });
      return;
    }

    if (selected.kind === "week") {
      setAiDraft({
        mode: "create_week",
        title: `Tuần ${selected.week.weekNumber}: ${selected.week.branchName}`,
        contextLabel: `Chủ đề: ${selected.theme.themeName}`,
        targets: { themeId: selected.theme.id, weekId: selected.week.id },
        payload: {
          themeName: selected.theme.themeName,
          branchName: selected.week.branchName,
          weekNumber: selected.week.weekNumber,
        },
        buildPrompt: (instruction) => {
          const extra = instruction ? ` Yêu cầu thêm: ${instruction}` : "";
          return `Soạn hoàn chỉnh Kế hoạch tuần ${selected.week.weekNumber} ("${selected.week.branchName}" thuộc chủ đề "${selected.theme.themeName}") rồi lưu thẳng lên Supabase.${extra}`;
        },
      });
      return;
    }

    setAiDraft({
      mode: "create_theme",
      title: `${selected.theme.themeName} (${selected.theme.weekCount} tuần)`,
      contextLabel: "Kế hoạch chủ đề • Độ tuổi 5–6 tuổi",
      targets: { themeId: selected.theme.id },
      payload: {
        themeName: selected.theme.themeName,
        weekCount: selected.theme.weekCount,
      },
      buildPrompt: (instruction) => {
        const extra = instruction ? ` Yêu cầu thêm: ${instruction}` : "";
        return `Soạn Kế hoạch chủ đề "${selected.theme.themeName}" (${selected.theme.weekCount} tuần, bảng mục tiêu MT/CS và chuẩn bị) rồi lưu lên Supabase.${extra}`;
      },
    });
  };

  const runPendingWebRequest = async (req: AiRequest) => {
    if (!app || !canSendMessage) return;
    setBusy(true);
    try {
      const { title } = describeRequest(req);
      await app.sendMessage({
        role: "user",
        content: [
          {
            type: "text",
            text: `Thực hiện yêu cầu đang chờ từ Web App: "${title}" (mã ${req.id}, chế độ ${req.mode}). Hãy gọi get_latest_request({ requestId: "${req.id}" }) để lấy đầy đủ ngữ cảnh, soạn theo Bộ Mẫu Chuẩn Tổng Hợp và lưu kết quả lên Supabase.`,
          },
        ],
      });
      setStatusMsg(`Đã đẩy "${title}" sang Trợ lý thực hiện!`);
    } finally {
      setBusy(false);
    }
  };

  const deletePendingRequest = async (opts: { requestId?: string; clearAll?: boolean }) => {
    if (!app || !isConnected || !canCallServer) return;
    setBusy(true);
    try {
      const res = await app.callServerTool({
        name: "app_delete_request",
        arguments: opts,
      });
      applyPayload(extractStructured<SidePaneState>(res));
    } catch {
      setStatusMsg("Không xóa được yêu cầu, cô vui lòng thử lại.");
    } finally {
      setBusy(false);
    }
  };

  const scheduled = state.themes
    .filter((t) => t.orderIndex !== null)
    .sort((a, b) => (a.orderIndex ?? 999) - (b.orderIndex ?? 999));
  const unscheduled = state.themes.filter((t) => t.orderIndex === null);

  const renderTheme = (theme: CompactTheme) => {
    const open = Boolean(expandedThemes[theme.id]);
    const borderCls = BORDER_MAP[theme.colorToken] || BORDER_MAP.amber;
    const badgeCls = BADGE_MAP[theme.colorToken] || BADGE_MAP.amber;
    const isSel = selected?.kind === "theme" && selected.theme.id === theme.id;

    return (
      <div
        key={theme.id}
        className={`rounded-2xl border-2 overflow-hidden bg-white transition ${borderCls} ${
          isSel ? "ring-2 ring-orange-300" : ""
        }`}
      >
        <div
          onClick={() => {
            setSelected({ kind: "theme", theme });
            setExpandedThemes((p) => ({ ...p, [theme.id]: !p[theme.id] }));
          }}
          className="px-2.5 py-2 flex items-center justify-between gap-2 cursor-pointer"
        >
          <div className="min-w-0">
            <div className="text-xs font-bold text-slate-800 truncate">{theme.themeName}</div>
            {theme.startDate && theme.endDate && (
              <div className="text-[10px] text-slate-500">
                {formatCompactVnDate(theme.startDate)} – {formatCompactVnDate(theme.endDate)}
              </div>
            )}
          </div>
          <div className="flex items-center gap-1 shrink-0 text-[11px] font-semibold text-slate-500">
            <span>{theme.weekCount} tuần</span>
            {open ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
          </div>
        </div>

        {open && (
          <div className="bg-white divide-y divide-slate-100">
            {theme.weeks.map((week) => {
              const wOpen = Boolean(expandedWeeks[week.id]);
              const isWSel = selected?.kind === "week" && selected.week.id === week.id;
              return (
                <div key={week.id}>
                  <div
                    onClick={() => {
                      setSelected({ kind: "week", theme, week });
                      setExpandedWeeks((p) => ({ ...p, [week.id]: !p[week.id] }));
                    }}
                    className={`px-2.5 py-1.5 flex items-center justify-between gap-2 cursor-pointer ${
                      isWSel ? "bg-orange-50" : "hover:bg-slate-50"
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={`w-5 h-5 rounded-full ${badgeCls} text-white text-[10.5px] font-bold flex items-center justify-center shrink-0`}
                      >
                        {week.weekInTheme}
                      </span>
                      <span className="text-[11.5px] font-semibold text-slate-700 truncate">
                        {week.branchName}
                      </span>
                    </div>
                    {wOpen ? <ChevronDown size={13} className="text-slate-400" /> : <ChevronRight size={13} className="text-slate-400" />}
                  </div>

                  {wOpen && (
                    <div className="px-2 pb-1.5 pt-0.5 bg-slate-50/70 space-y-0.5">
                      {week.days.map((day) => {
                        const isDSel = selected?.kind === "day" && selected.day.id === day.id;
                        return (
                          <button
                            key={day.id}
                            type="button"
                            onClick={() => setSelected({ kind: "day", theme, week, day })}
                            className={`w-full text-left flex items-center justify-between gap-1.5 px-2 py-1 rounded-lg text-[11px] cursor-pointer ${
                              isDSel
                                ? "bg-orange-500 text-white font-semibold"
                                : "hover:bg-slate-200/70 text-slate-600"
                            }`}
                          >
                            <span className="truncate">
                              <strong>{dayOfWeekShortLabel(day.dayOfWeek)}</strong>{" "}
                              {day.isHoliday
                                ? day.eventLabel || "Nghỉ lễ"
                                : day.topic || day.domain}
                            </span>
                            {day.lessonId && (
                              <BookCheck
                                size={12}
                                className={isDSel ? "text-white shrink-0" : "text-emerald-600 shrink-0"}
                              />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="h-screen flex flex-col bg-slate-50 text-slate-800 overflow-hidden">
      {/* Header gọn 1 dòng */}
      <header className="px-3 py-2.5 bg-white border-b border-slate-200 flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-7 h-7 rounded-lg bg-orange-500 text-white flex items-center justify-center shrink-0">
            <BookOpen size={15} />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-bold text-slate-900 truncate">
              Trợ lý Sổ tay 35 tuần
            </div>
            <div className="text-[10.5px] text-slate-500 truncate">
              {state.classLabel || "Đồng bộ trực tiếp Web App"}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => void openWebApp()}
            className="px-2 py-1 rounded-lg bg-orange-50 hover:bg-orange-100 text-orange-700 border border-orange-200/80 text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
            title="Mở Web App MamNonStudio Online"
          >
            <ExternalLink size={12} />
            Web App
          </button>
          <button
            type="button"
            onClick={() => void refresh()}
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
            title="Làm mới"
          >
            <RefreshCw size={14} className={busy ? "animate-spin text-orange-500" : ""} />
          </button>
        </div>
      </header>

      {/* Thông báo bản cập nhật Plugin mới từ GitHub Pages */}
      {state.updateInfo?.hasUpdate && (
        <div className="mx-3 mt-2.5 px-2.5 py-2 rounded-xl bg-sky-50 border border-sky-200 flex items-center justify-between gap-2 shrink-0">
          <div className="min-w-0">
            <div className="text-[11px] font-bold text-sky-900 truncate">
              Có bản cập nhật mới (v{state.updateInfo.latestVersion}
              {state.updateInfo.latestCommit ? ` • ${state.updateInfo.latestCommit}` : ""})
            </div>
            {state.updateInfo.notes && (
              <div className="text-[10px] text-sky-700 truncate" title={state.updateInfo.notes}>
                {state.updateInfo.notes}
              </div>
            )}
          </div>
          <button
            type="button"
            disabled={updatingPlugin || busy || !canCallServer}
            onClick={() => void applyPluginUpdateNow()}
            className="px-2.5 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-700 disabled:opacity-60 text-white text-[11px] font-bold flex items-center gap-1 shrink-0 cursor-pointer"
          >
            {updatingPlugin ? <Loader2 size={12} className="animate-spin" /> : <Download size={12} />}
            {updatingPlugin ? "Đang tải..." : "Cập nhật"}
          </button>
        </div>
      )}

      {/* Thông báo sau khi vừa cập nhật xong */}
      {state.justUpdated && (
        <div className="mx-3 mt-2.5 px-2.5 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-[11px] text-emerald-800 font-medium shrink-0">
          Đã cập nhật bản mới! Hãy <strong>đóng và mở lại Side Pane</strong> (hoặc Reload Antigravity) để áp dụng ngay.
        </div>
      )}

      {/* Thông báo chưa cấu hình (nếu lần đầu cài) */}
      {!state.configured && (
        <div className="m-3 p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-xs text-amber-900 space-y-1">
          <div className="font-bold">Chưa kết nối cơ sở dữ liệu lớp học</div>
          <p className="text-[11px] leading-relaxed">
            {state.configError || "Vui lòng nhờ người phụ trách kỹ thuật hoàn tất bước cấu hình kết nối ban đầu."}
          </p>
        </div>
      )}

      {/* Yêu cầu đang chờ gửi từ Web App Online */}
      {state.pendingRequests.length > 0 && (
        <div className="mx-3 mt-2.5 p-2.5 rounded-xl bg-violet-50 border border-violet-200 space-y-2 shrink-0">
          <div className="flex items-center justify-between gap-2">
            <div className="text-[11px] font-bold text-violet-800 flex items-center gap-1.5 min-w-0">
              <Bell size={13} className="shrink-0" />
              <span className="truncate">
                Có {state.pendingRequests.length} yêu cầu chờ từ Web App
              </span>
            </div>
            {state.pendingRequests.length > 1 && (
              <button
                type="button"
                disabled={busy || !canCallServer}
                onClick={() => void deletePendingRequest({ clearAll: true })}
                className="text-[10.5px] font-semibold text-violet-700 hover:text-rose-600 disabled:opacity-50 shrink-0 cursor-pointer"
                title="Xóa toàn bộ yêu cầu đang chờ"
              >
                Xóa tất cả
              </button>
            )}
          </div>

          <div className="max-h-48 overflow-y-auto space-y-1.5 pr-0.5">
            {state.pendingRequests.map((req) => {
              const { title, subtitle } = describeRequest(req);
              const timeText = formatRequestTime(req.createdAt);
              return (
                <div
                  key={req.id}
                  className="rounded-lg bg-white border border-violet-200/80 p-2 flex items-start justify-between gap-2"
                >
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex items-center gap-1.5 text-[10px]">
                      <span className="px-1.5 py-0.5 rounded bg-violet-100 text-violet-800 font-semibold">
                        {MODE_LABELS[req.mode] || req.mode}
                      </span>
                      {timeText && <span className="text-slate-400">{timeText}</span>}
                    </div>
                    <div className="text-[11.5px] font-semibold text-slate-800 truncate" title={title}>
                      {title}
                    </div>
                    {subtitle && (
                      <div className="text-[10.5px] text-slate-500 truncate" title={subtitle}>
                        {subtitle}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-1 shrink-0 pt-0.5">
                    <button
                      type="button"
                      disabled={busy || !canSendMessage}
                      onClick={() => void runPendingWebRequest(req)}
                      className="px-2 py-1 rounded-md bg-violet-600 hover:bg-violet-700 disabled:opacity-50 text-white text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                      title={canSendMessage ? "Chạy yêu cầu này ngay" : "Cần mở Side Pane cạnh khung chat để chạy"}
                    >
                      <Sparkles size={11} />
                      Chạy
                    </button>
                    <button
                      type="button"
                      disabled={busy || !canCallServer}
                      onClick={() => void deletePendingRequest({ requestId: req.id })}
                      className="p-1 rounded-md text-slate-400 hover:text-rose-600 hover:bg-rose-50 disabled:opacity-50 cursor-pointer"
                      title="Xóa yêu cầu này"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Cây chọn nhanh 3 cấp */}
      <div className="flex-1 overflow-y-auto p-3 space-y-2">
        {scheduled.map(renderTheme)}

        {unscheduled.length > 0 && (
          <div className="pt-2 mt-2 border-t border-dashed border-slate-200 space-y-2">
            <div className="text-[10.5px] font-bold uppercase text-slate-400 flex items-center gap-1 px-1">
              <Clock size={12} />
              Chưa xếp lịch ({unscheduled.length})
            </div>
            {unscheduled.map(renderTheme)}
          </div>
        )}

        {state.configured && state.themes.length === 0 && (
          <div className="text-center py-8 px-3 text-xs text-slate-400">
            Chưa có chủ đề nào. Cô mở Web App Online và bấm <strong>Khởi tạo khung 35 tuần chuẩn</strong> nhé!
          </div>
        )}
      </div>

      {/* Bảng lệnh AI 1 chạm ở đáy Side Pane */}
      <div className="p-3 bg-white border-t border-slate-200 space-y-2 shrink-0">
        {statusMsg && (
          <div className="text-[11px] text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg px-2.5 py-1.5">
            {statusMsg}
          </div>
        )}

        <div className="text-[11px] text-slate-500 truncate">
          Đang chọn:{" "}
          <strong className="text-slate-800">
            {selected
              ? selected.kind === "day"
                ? `${dayOfWeekShortLabel(selected.day.dayOfWeek)} — ${selected.day.topic || selected.day.domain}`
                : selected.kind === "week"
                  ? `Tuần ${selected.week.weekNumber}: ${selected.week.branchName}`
                  : `Chủ đề: ${selected.theme.themeName}`
              : "Chọn 1 Chủ đề / Tuần / Ngày phía trên"}
          </strong>
        </div>

        {selected?.kind === "day" && (
          <div className="grid grid-cols-3 gap-1.5">
            {(
              [
                ["create_game", "Trò chơi", "Trò chơi 12 chặng", Gamepad2, "bg-emerald-50 text-emerald-700 hover:bg-emerald-100"],
                ["create_slide", "Slide 16:9", "Slide 16:9", Presentation, "bg-orange-50 text-orange-700 hover:bg-orange-100"],
                ["create_worksheet", "Phiếu BT", "Phiếu bài tập A4", FileSpreadsheet, "bg-sky-50 text-sky-700 hover:bg-sky-100"],
              ] as const
            ).map(([mode, label, fullLabel, Icon, cls]) => (
              <button
                key={mode}
                type="button"
                disabled={busy || !state.configured}
                onClick={() => {
                  const topic = selected.day.topic || selected.day.domain || "Hoạt động học";
                  setAiDraft({
                    mode,
                    title: topic,
                    contextLabel: `${fullLabel} • ${selected.theme.themeName} — ${selected.week.branchName}`,
                    targets: {
                      themeId: selected.theme.id,
                      weekId: selected.week.id,
                      dayId: selected.day.id,
                      lessonId: selected.day.lessonId,
                    },
                    payload: {
                      themeName: selected.theme.themeName,
                      branchName: selected.week.branchName,
                      topic,
                      domain: selected.day.domain,
                    },
                    buildPrompt: (instruction) => {
                      const extra = instruction ? ` Yêu cầu thêm: ${instruction}` : "";
                      return `Sinh ${fullLabel} bám sát bài "${topic}" (${selected.theme.themeName} — ${selected.week.branchName}) rồi gọi save_teaching_asset lưu thẳng lên Supabase.${extra}`;
                    },
                  });
                }}
                className={`py-1.5 px-2 rounded-xl text-[11px] font-semibold flex items-center justify-center gap-1 cursor-pointer ${cls}`}
              >
                <Icon size={12} />
                {label}
              </button>
            ))}
          </div>
        )}

        <button
          type="button"
          disabled={!selected || busy || !state.configured}
          onClick={openSelectedModal}
          className="w-full py-2 rounded-xl bg-orange-500 hover:bg-orange-600 disabled:opacity-50 text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-xs cursor-pointer"
        >
          <Send size={13} />
          {selected?.kind === "day"
            ? selected.day.lessonId
              ? "Nâng cấp Giáo án chi tiết"
              : "Soạn Giáo án chi tiết"
            : selected?.kind === "week"
              ? "Soạn Kế hoạch tuần"
              : "Soạn Kế hoạch chủ đề"}
        </button>
      </div>

      {aiDraft && (
        <AiRequestModal
          draft={aiDraft}
          onClose={() => setAiDraft(null)}
          onConfirm={async (instruction) => {
            await sendToAssistant(
              aiDraft.mode,
              aiDraft.targets,
              aiDraft.buildPrompt(instruction),
              {
                ...aiDraft.payload,
                ...(instruction ? { instruction } : {}),
              },
            );
          }}
        />
      )}
    </div>
  );
};
