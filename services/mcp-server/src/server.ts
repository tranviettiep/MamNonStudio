import fs from "node:fs/promises";
import path from "node:path";
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import {
  CallToolRequestSchema,
  ListResourcesRequestSchema,
  ListToolsRequestSchema,
  ReadResourceRequestSchema,
  type Tool,
} from "@modelcontextprotocol/sdk/types.js";
import {
  AiRequestModeSchema,
  LessonPlanSchema,
  ThemePlanSchema,
  WeekPlanSchema,
} from "@mamnonstudio/shared";
import { SupabaseNotebookStore } from "./supabase-store.js";
import { applyPluginUpdate, checkForPluginUpdate } from "./updater.js";

export const APP_URI = "ui://mamnonstudio/sidepane.html";
export const APP_MIME_TYPE = "text/html;profile=mcp-app";

const APP_ONLY_META = {
  ui: { visibility: ["app"] },
};

export const REGISTERED_TOOLS: Tool[] = [
  {
    name: "open_mamnon_studio",
    title: "MamNonStudio (35 tuần)",
    description:
      "Mở bảng điều khiển cây 35 tuần siêu gọn trên Side Pane của Antigravity và đồng bộ dữ liệu mới nhất từ Supabase.",
    inputSchema: {
      type: "object",
      properties: {
        notice: {
          type: "string",
          description: "Thông báo ngắn hiển thị sau khi Trợ lý lưu xong bài.",
        },
      },
    },
    _meta: {
      ui: { resourceUri: APP_URI },
      "com.google.antigravity/ui": {
        entrypoints: [
          { type: "aux_pane", title: "MamNonStudio (35 tuần)" },
          { type: "global", title: "MamNonStudio" },
        ],
      },
    },
  },
  // App-only tools (ẩn với Model)
  {
    name: "app_get_tree",
    title: "Tải cây 35 tuần cho Side Pane",
    description: "Lấy cây Chủ đề -> Tuần -> Ngày gọn nhẹ từ Supabase.",
    inputSchema: { type: "object", properties: {} },
    _meta: APP_ONLY_META,
  },
  {
    name: "app_enqueue_request",
    title: "Ghi yêu cầu soạn/nâng cấp vào Supabase",
    description: "Tạo bản ghi yêu cầu mới trong bảng ai_requests.",
    inputSchema: {
      type: "object",
      properties: {
        mode: { type: "string" },
        themeId: { type: "string" },
        weekId: { type: "string" },
        dayId: { type: "string" },
        lessonId: { type: "string" },
        payload: { type: "object" },
      },
      required: ["mode"],
    },
    _meta: APP_ONLY_META,
  },
  {
    name: "app_delete_request",
    title: "Xóa yêu cầu đang chờ trên Supabase",
    description: "Xóa 1 hoặc toàn bộ yêu cầu trạng thái pending của cô giáo khỏi bảng ai_requests.",
    inputSchema: {
      type: "object",
      properties: {
        requestId: { type: "string" },
        clearAll: { type: "boolean" },
      },
    },
    _meta: APP_ONLY_META,
  },
  {
    name: "app_apply_update",
    title: "Cập nhật Plugin MamNonStudio lên bản mới nhất",
    description: "Tải gói plugin mới nhất từ GitHub Pages và ghi đè thư mục plugin (giữ nguyên .env tài khoản).",
    inputSchema: { type: "object", properties: {} },
    _meta: APP_ONLY_META,
  },
  // Model tools (Gemini Pro Agent)
  {
    name: "get_latest_request",
    title: "Đọc yêu cầu mới nhất từ Web App / Side Pane",
    description:
      "Trả về thông tin lớp học và yêu cầu soạn/nâng cấp đang chờ trong bảng ai_requests trên Supabase (có thể truyền requestId để lấy đúng yêu cầu đã chọn).",
    inputSchema: {
      type: "object",
      properties: {
        requestId: {
          type: "string",
          description: "Mã ai_requests cụ thể cần đọc (tùy chọn; bỏ trống để lấy yêu cầu pending mới nhất).",
        },
      },
    },
  },
  {
    name: "get_tree_overview",
    title: "Xem tổng quan cây 35 tuần trên Supabase",
    description:
      "Lấy danh sách các chủ đề, tuần và ngày hiện có trên Supabase để nắm đúng ID và ngữ cảnh.",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "save_lesson",
    title: "Lưu giáo án chi tiết lên Supabase",
    description:
      "Kiểm tra schema, chạy soát lỗi QA tự động, lưu giáo án lên Supabase và tự động liên kết vào Kế hoạch ngày (đồng bộ Realtime sang Web App).",
    inputSchema: {
      type: "object",
      properties: {
        lesson: { type: "object", description: "Đối tượng LessonPlan chuẩn schema v2.0" },
        requestId: { type: "string", description: "Mã ai_requests để đánh dấu hoàn thành (tùy chọn)" },
      },
      required: ["lesson"],
    },
  },
  {
    name: "save_week",
    title: "Lưu Kế hoạch tuần lên Supabase",
    description: "Lưu nội dung Kế hoạch tuần và các ngày chưa sửa tay lên Supabase.",
    inputSchema: {
      type: "object",
      properties: {
        week: { type: "object", description: "Đối tượng WeekPlan chuẩn schema v2.0" },
        requestId: { type: "string" },
      },
      required: ["week"],
    },
  },
  {
    name: "save_theme",
    title: "Lưu Kế hoạch chủ đề lên Supabase",
    description: "Lưu bảng mục tiêu MT/CS và chuẩn bị của Kế hoạch chủ đề lên Supabase.",
    inputSchema: {
      type: "object",
      properties: {
        theme: { type: "object", description: "Đối tượng ThemePlan chuẩn schema v2.0" },
        requestId: { type: "string" },
      },
      required: ["theme"],
    },
  },
  {
    name: "export_docx",
    title: "Xuất giáo án ra tệp Word (.docx)",
    description:
      "Xuất một giáo án từ Supabase thành tệp Word chuẩn A4 Times New Roman tại thư mục cục bộ.",
    inputSchema: {
      type: "object",
      properties: {
        lessonId: { type: "string" },
      },
      required: ["lessonId"],
    },
  },
  {
    name: "save_teaching_asset",
    title: "Lưu Trò chơi / Slide 16:9 / Phiếu bài tập lên Supabase",
    description:
      "Lưu học liệu tương tác (game: payload.config chuẩn LessonConfig; slide_html: payload.html 16:9; worksheet: payload.html chuẩn in A4) lên Supabase để Web App trình chiếu ngay.",
    inputSchema: {
      type: "object",
      properties: {
        assetType: { type: "string", enum: ["game", "slide_html", "worksheet"] },
        title: { type: "string" },
        lessonId: { type: "string" },
        dayPlanId: { type: "string" },
        payload: { type: "object" },
        requestId: { type: "string" },
      },
      required: ["assetType", "title", "payload"],
    },
  },
  {
    name: "read_reference_file",
    title: "Đọc tài liệu mẫu của trường (.docx / .pdf)",
    description: "Đọc văn bản từ thư mục MauCuaTruong trên máy để soạn bám đúng mẫu trường.",
    inputSchema: {
      type: "object",
      properties: {
        fileName: { type: "string" },
      },
      required: ["fileName"],
    },
  },
];

async function readAppHtml(htmlPath: string): Promise<string> {
  try {
    return await fs.readFile(htmlPath, "utf-8");
  } catch {
    return `<!doctype html><html lang="vi"><head><meta charset="utf-8"><title>MamNonStudio</title></head><body style="font-family:system-ui,sans-serif;padding:24px"><h3>Chưa tìm thấy tệp giao diện Side Pane</h3><p>Vui lòng chạy <code>npm run build:plugin</code>.</p></body></html>`;
  }
}

export function createMamNonMcpServer(options: {
  store: SupabaseNotebookStore;
  appHtmlPath: string;
  pluginRoot?: string;
  manifestUrl?: string;
}): Server {
  const { store, appHtmlPath } = options;
  const pluginRoot = options.pluginRoot || path.resolve(path.dirname(appHtmlPath), "..");
  const manifestUrl =
    options.manifestUrl ||
    `${store.webAppUrl.replace(/\/+$/, "")}/plugin/manifest.json`;

  const server = new Server(
    { name: "mamnonstudio", version: "2.0.0" },
    { capabilities: { tools: {}, resources: {} } },
  );

  server.setRequestHandler(ListResourcesRequestSchema, async () => ({
    resources: [
      {
        uri: APP_URI,
        name: "MamNonStudio — Trợ lý 35 tuần",
        mimeType: APP_MIME_TYPE,
        _meta: { ui: { prefersBorder: false } },
      },
    ],
  }));

  server.setRequestHandler(ReadResourceRequestSchema, async (req) => {
    if (req.params.uri !== APP_URI) {
      throw new Error(`Không tìm thấy resource: ${req.params.uri}`);
    }
    const html = await readAppHtml(appHtmlPath);
    return {
      contents: [
        {
          uri: APP_URI,
          mimeType: APP_MIME_TYPE,
          text: html,
          _meta: { ui: { prefersBorder: false } },
        },
      ],
    };
  });

  server.setRequestHandler(ListToolsRequestSchema, async () => ({
    tools: REGISTERED_TOOLS,
  }));

  server.setRequestHandler(CallToolRequestSchema, async (request) => {
    const name = request.params.name;
    const args = (request.params.arguments ?? {}) as Record<string, unknown>;

    switch (name) {
      case "open_mamnon_studio": {
        const notice = typeof args.notice === "string" ? args.notice : undefined;
        const [tree, updateInfo] = await Promise.all([
          store.getCompactTree(),
          checkForPluginUpdate({ pluginRoot, manifestUrl }),
        ]);
        return {
          content: [
            {
              type: "text",
              text: notice || `Đã mở MamNonStudio (${tree.themes.length} chủ đề).`,
            },
          ],
          structuredContent: { ...tree, updateInfo, notice },
        };
      }

      case "app_get_tree": {
        const [tree, updateInfo] = await Promise.all([
          store.getCompactTree(),
          checkForPluginUpdate({ pluginRoot, manifestUrl }),
        ]);
        return {
          content: [{ type: "text", text: "OK" }],
          structuredContent: { ...tree, updateInfo },
        };
      }

      case "app_apply_update": {
        const result = await applyPluginUpdate({ pluginRoot, manifestUrl });
        const tree = await store.getCompactTree();
        return {
          content: [{ type: "text", text: result.message }],
          structuredContent: {
            ...tree,
            updateInfo: {
              currentVersion: result.updatedVersion,
              currentCommit: result.updatedCommit,
              latestVersion: result.updatedVersion,
              latestCommit: result.updatedCommit,
              hasUpdate: false,
            },
            justUpdated: true,
            notice: result.message,
          },
        };
      }

      case "app_enqueue_request": {
        const mode = AiRequestModeSchema.parse(args.mode);
        const id = await store.enqueueRequest({
          mode,
          themeId: typeof args.themeId === "string" ? args.themeId : undefined,
          weekId: typeof args.weekId === "string" ? args.weekId : undefined,
          dayId: typeof args.dayId === "string" ? args.dayId : undefined,
          lessonId: typeof args.lessonId === "string" ? args.lessonId : undefined,
          payload: (args.payload as Record<string, unknown>) ?? {},
        });
        return {
          content: [{ type: "text", text: `Đã tạo yêu cầu ${id}` }],
          structuredContent: { id },
        };
      }

      case "app_delete_request": {
        const requestId = typeof args.requestId === "string" ? args.requestId : undefined;
        const clearAll = Boolean(args.clearAll);
        const deleted = await store.deletePendingRequest({ requestId, clearAll });
        const tree = await store.getCompactTree();
        return {
          content: [{ type: "text", text: `Đã xóa ${deleted} yêu cầu đang chờ.` }],
          structuredContent: { ...tree, notice: `Đã xóa ${deleted} yêu cầu đang chờ.` },
        };
      }

      case "get_latest_request": {
        const requestId = typeof args.requestId === "string" ? args.requestId : undefined;
        const data = await store.getLatestRequest(requestId);
        return {
          content: [{ type: "text", text: JSON.stringify(data, null, 2) }],
        };
      }

      case "get_tree_overview": {
        const tree = await store.getCompactTree();
        return {
          content: [{ type: "text", text: JSON.stringify(tree, null, 2) }],
        };
      }

      case "save_lesson": {
        const lesson = LessonPlanSchema.parse(args.lesson);
        const requestId = typeof args.requestId === "string" ? args.requestId : undefined;
        const res = await store.saveLesson(lesson, requestId);
        return {
          content: [{ type: "text", text: JSON.stringify({ saved: true, ...res }, null, 2) }],
        };
      }

      case "save_week": {
        const week = WeekPlanSchema.parse(args.week);
        const requestId = typeof args.requestId === "string" ? args.requestId : undefined;
        const res = await store.saveWeek(week, requestId);
        return {
          content: [{ type: "text", text: JSON.stringify({ saved: true, ...res }, null, 2) }],
        };
      }

      case "save_theme": {
        const theme = ThemePlanSchema.parse(args.theme);
        const requestId = typeof args.requestId === "string" ? args.requestId : undefined;
        const res = await store.saveTheme(theme, requestId);
        return {
          content: [{ type: "text", text: JSON.stringify({ saved: true, ...res }, null, 2) }],
        };
      }

      case "export_docx": {
        const lessonId = String(args.lessonId ?? "");
        const out = await store.exportLessonDocx(lessonId);
        return {
          content: [{ type: "text", text: JSON.stringify(out, null, 2) }],
        };
      }

      case "save_teaching_asset": {
        const assetType = String(args.assetType) as "game" | "slide_html" | "worksheet";
        if (!["game", "slide_html", "worksheet"].includes(assetType)) {
          throw new Error("assetType phải là game, slide_html hoặc worksheet.");
        }
        const res = await store.saveTeachingAsset({
          assetType,
          title: String(args.title ?? "Học liệu mới"),
          lessonId: typeof args.lessonId === "string" ? args.lessonId : undefined,
          dayPlanId: typeof args.dayPlanId === "string" ? args.dayPlanId : undefined,
          payload: (args.payload as Record<string, unknown>) ?? {},
          requestId: typeof args.requestId === "string" ? args.requestId : undefined,
        });
        return {
          content: [{ type: "text", text: JSON.stringify({ saved: true, ...res }, null, 2) }],
        };
      }

      case "read_reference_file": {
        const fileName = String(args.fileName ?? "");
        const result = await store.readLocalReferenceFile(fileName);
        return {
          content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
        };
      }

      default:
        throw new Error(`Không hỗ trợ tool: ${name}`);
    }
  });

  return server;
}
