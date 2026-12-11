import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const pluginDir = path.join(rootDir, "plugin");
const pluginDistDir = path.join(pluginDir, "dist");
const sidePaneHtmlSrc = path.join(rootDir, "apps", "mcp-sidepane", "dist", "index.html");
const sidePaneHtmlDest = path.join(pluginDistDir, "app.html");
const serverEntry = path.join(rootDir, "services", "mcp-server", "src", "index.ts");
const serverOut = path.join(pluginDistDir, "server.mjs");

async function copyDir(src, dest) {
  await fs.mkdir(dest, { recursive: true });
  const entries = await fs.readdir(src, { withFileTypes: true });
  for (const entry of entries) {
    const s = path.join(src, entry.name);
    const d = path.join(dest, entry.name);
    if (entry.isDirectory()) {
      await copyDir(s, d);
    } else {
      await fs.copyFile(s, d);
    }
  }
}

async function main() {
  await fs.mkdir(pluginDistDir, { recursive: true });

  const stat = await fs.stat(sidePaneHtmlSrc);
  if (stat.size === 0 || stat.size >= 10 * 1024 * 1024) {
    throw new Error(`Kích thước app.html không hợp lệ: ${stat.size} bytes`);
  }
  await fs.copyFile(sidePaneHtmlSrc, sidePaneHtmlDest);

  await build({
    entryPoints: [serverEntry],
    bundle: true,
    platform: "node",
    format: "esm",
    target: "node20",
    outfile: serverOut,
    external: ["pdfjs-dist", "pdfjs-dist/*"],
    banner: {
      js: 'import { createRequire as __createRequire } from "node:module"; const require = __createRequire(import.meta.url);',
    },
  });

  const pdfjsSrc = path.join(rootDir, "node_modules", "pdfjs-dist");
  const pdfjsDest = path.join(pluginDistDir, "node_modules", "pdfjs-dist");
  await fs.rm(pdfjsDest, { recursive: true, force: true });
  await copyDir(pdfjsSrc, pdfjsDest);

  const serverStat = await fs.stat(serverOut);
  console.log(
    `[build-plugin] Built app.html (${(stat.size / 1024).toFixed(1)} KB) & server.mjs (${(serverStat.size / 1024).toFixed(1)} KB)`,
  );

  if (process.argv.includes("--install")) {
    const installDir = path.join(os.homedir(), ".gemini", "config", "plugins", "mamnon-studio");
    try {
      await fs.rm(installDir, { recursive: true, force: true });
    } catch {
      // Ignore locked handle on Windows and overwrite in place
    }
    await copyDir(pluginDir, installDir);
    console.log(`[build-plugin] Installed plugin to ${installDir}`);
  }
}

main().catch((err) => {
  console.error("[build-plugin] Failed:", err);
  process.exit(1);
});
