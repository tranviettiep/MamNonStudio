import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { createMamNonMcpServer } from "./server.js";
import { SupabaseNotebookStore } from "./supabase-store.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function loadLocalEnvFile(filePath: string): void {
  if (!fs.existsSync(filePath)) return;
  const raw = fs.readFileSync(filePath, "utf-8").replace(/^\uFEFF/, "");
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq <= 0) continue;
    const key = trimmed.slice(0, eq).trim();
    const val = trimmed.slice(eq + 1).trim().replace(/^["']|["']$/g, "");
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

function parseArg(name: string): string | undefined {
  const prefix = `--${name}=`;
  const found = process.argv.find((a) => a.startsWith(prefix));
  return found ? found.slice(prefix.length) : undefined;
}

async function main() {
  const dataDir =
    parseArg("data_dir") ||
    process.env.MAMNON_DATA_DIR ||
    path.resolve(__dirname, "..", "data");

  // Load .env from data_dir (installed plugin), legacy plugin-data path, or workspace root (dev)
  loadLocalEnvFile(path.join(dataDir, ".env"));
  loadLocalEnvFile(path.join(os.homedir(), ".gemini", "config", "plugin-data", "mamnon-studio", ".env"));
  loadLocalEnvFile(path.resolve(__dirname, "..", ".env"));

  const appHtmlPath =
    parseArg("app_html") ||
    path.resolve(__dirname, "app.html");

  const usePasswordAuth = Boolean(
    process.env.MAMNON_TEACHER_EMAIL && process.env.MAMNON_TEACHER_PASSWORD,
  );
  const store = new SupabaseNotebookStore({
    supabaseUrl: process.env.SUPABASE_URL || "",
    supabaseKey: usePasswordAuth
      ? process.env.SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || ""
      : process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_PUBLISHABLE_KEY || "",
    teacherUserId: process.env.MAMNON_TEACHER_USER_ID || "",
    teacherEmail: process.env.MAMNON_TEACHER_EMAIL || "",
    teacherPassword: process.env.MAMNON_TEACHER_PASSWORD || "",
    webAppUrl: process.env.MAMNON_WEB_APP_URL || "https://tranviettiep.github.io/MamNonStudio/",
    dataDir,
  });

  const pluginRoot = path.resolve(path.dirname(appHtmlPath), "..");
  const manifestUrl =
    process.env.MAMNON_PLUGIN_MANIFEST_URL ||
    `${store.webAppUrl.replace(/\/+$/, "")}/plugin/manifest.json`;

  const server = createMamNonMcpServer({ store, appHtmlPath, pluginRoot, manifestUrl });
  const transport = new StdioServerTransport();
  await server.connect(transport);
}

main().catch((err) => {
  console.error("[mamnonstudio-mcp] Fatal error:", err);
  process.exit(1);
});
