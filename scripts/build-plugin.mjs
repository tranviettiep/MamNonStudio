import crypto from "node:crypto";
import { execFileSync } from "node:child_process";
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
const buildMetaOut = path.join(pluginDistDir, "build-meta.json");

const DEFAULT_PUBLIC_BASE_URL = "https://tranviettiep.github.io/MamNonStudio/plugin";
const PLUGIN_TRACKED_PATHS = [
  "apps/mcp-sidepane",
  "services/mcp-server",
  "packages/shared",
  "plugin",
];

async function copyDir(src, dest, { excludeEnv = false } = {}) {
  await fs.mkdir(dest, { recursive: true });
  const entries = await fs.readdir(src, { withFileTypes: true });
  for (const entry of entries) {
    if (excludeEnv && entry.name.startsWith(".env")) continue;
    const s = path.join(src, entry.name);
    const d = path.join(dest, entry.name);
    if (entry.isDirectory()) {
      await copyDir(s, d, { excludeEnv });
    } else {
      await fs.copyFile(s, d);
    }
  }
}

function getGitPluginInfo() {
  try {
    const commit = execFileSync(
      "git",
      ["log", "-1", "--format=%h", "--", ...PLUGIN_TRACKED_PATHS],
      { cwd: rootDir, encoding: "utf-8", stdio: ["ignore", "pipe", "ignore"] },
    ).trim();
    const subject = execFileSync(
      "git",
      ["log", "-1", "--format=%s", "--", ...PLUGIN_TRACKED_PATHS],
      { cwd: rootDir, encoding: "utf-8", stdio: ["ignore", "pipe", "ignore"] },
    ).trim();
    return {
      pluginCommit: commit || "local",
      notes: subject || "",
    };
  } catch {
    return { pluginCommit: "local", notes: "" };
  }
}

function buildInstallPs1() {
  return `param(
  [string]$TeacherEmail = "",
  [string]$TeacherPassword = "",
  [switch]$SkipEnv,
  [string]$SupabaseUrl = "https://pfolsfadcmtbjnydvrpq.supabase.co",
  [string]$PublishableKey = "sb_publishable_hETO5FxXym8HbS7ulMMb1A_Z-Xvb6el"
)

$ErrorActionPreference = "Stop"

$nodeCmd = Get-Command node -ErrorAction SilentlyContinue
if (-not $nodeCmd) {
  throw "Chua cai dat Node.js. Vui long cai Node.js 20 LTS tro len (https://nodejs.org) roi chay lai."
}
Write-Host "Da phat hien Node.js: $((& node -v).Trim())" -ForegroundColor Gray

$sourcePlugin = Join-Path $PSScriptRoot "mamnon-studio"
if (-not (Test-Path (Join-Path $sourcePlugin "plugin.json"))) {
  throw "Khong tim thay thu muc 'mamnon-studio' ben canh install.ps1."
}

$targetPlugin = Join-Path $HOME ".gemini\\config\\plugins\\mamnon-studio"
New-Item -ItemType Directory -Force -Path (Split-Path -Parent $targetPlugin) | Out-Null

if (Test-Path $targetPlugin) {
  try {
    Remove-Item -Recurse -Force $targetPlugin -ErrorAction Stop
  } catch {
    Write-Host "Thu muc plugin cu dang duoc mo, tien hanh ghi de truc tiep..." -ForegroundColor Yellow
  }
}

New-Item -ItemType Directory -Force -Path $targetPlugin | Out-Null
Copy-Item -Path (Join-Path $sourcePlugin "*") -Destination $targetPlugin -Recurse -Force
Write-Host "Da cai plugin vao: $targetPlugin" -ForegroundColor Green

$pluginDataDir = Join-Path $HOME ".gemini\\antigravity\\plugin_data\\mamnon-studio"
$envPath = Join-Path $pluginDataDir ".env"
New-Item -ItemType Directory -Force -Path $pluginDataDir | Out-Null

$needEnv = (-not $SkipEnv) -and ((-not (Test-Path $envPath)) -or ($TeacherEmail -and $TeacherPassword))
if ($needEnv) {
  if (-not $TeacherEmail) {
    $TeacherEmail = Read-Host "Nhap Email tai khoan co giao (da dang ky tren Web App MamNonStudio)"
  }
  if (-not $TeacherPassword) {
    $secPwd = Read-Host "Nhap Mat khau tai khoan co giao" -AsSecureString
    $bstr = [System.Runtime.InteropServices.Marshal]::SecureStringToBSTR($secPwd)
    try {
      $TeacherPassword = [System.Runtime.InteropServices.Marshal]::PtrToStringAuto($bstr)
    } finally {
      [System.Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr)
    }
  }

  $envLines = @(
    "SUPABASE_URL=$SupabaseUrl",
    "SUPABASE_PUBLISHABLE_KEY=$PublishableKey",
    "MAMNON_TEACHER_EMAIL=$TeacherEmail",
    "MAMNON_TEACHER_PASSWORD=$TeacherPassword"
  )
  [System.IO.File]::WriteAllText($envPath, ($envLines -join "\`r\`n") + "\`r\`n", (New-Object System.Text.UTF8Encoding $false))
  Write-Host "Da luu cau hinh tai khoan an toan tai: $envPath" -ForegroundColor Green
} elseif (Test-Path $envPath) {
  Write-Host "Giu nguyen file cau hinh tai khoan hien co tai: $envPath" -ForegroundColor Cyan
}

Write-Host ""
Write-Host "Hoan tat cai dat Plugin MamNonStudio!" -ForegroundColor Cyan
Write-Host "Hay khoi dong lai (Reload) Antigravity, sau do mo Side Pane -> 'MamNonStudio (35 tuan)'." -ForegroundColor Cyan
`;
}

function buildInstallForAiMd(manifestUrl) {
  return `# Hướng dẫn cài đặt & cập nhật Plugin MamNonStudio (cho Antigravity AI)

Khi người dùng yêu cầu cài đặt plugin từ thư mục/gói này, AI hãy thực hiện lần lượt các bước sau:

## Bước 1: Kiểm tra môi trường
- Kiểm tra máy đã cài Node.js 20+ chưa (\`node -v\`). Nếu chưa có, báo người dùng cài Node.js LTS từ https://nodejs.org rồi thử lại.

## Bước 2: Cài đặt thư mục Plugin
- Sao chép toàn bộ nội dung thư mục \`mamnon-studio/\` vào đúng đường dẫn toàn cục của Antigravity:
  - Windows: \`%USERPROFILE%\\.gemini\\config\\plugins\\mamnon-studio\\\`
  - macOS / Linux: \`~/.gemini/config/plugins/mamnon-studio/\`
- **Tuyệt đối không sửa tay file \`~/.gemini/config/config.json\`** (Antigravity tự phát hiện plugin trong thư mục \`plugins/\`).

## Bước 3: Thiết lập kết nối tài khoản cô giáo (chỉ cần làm 1 lần đầu)
- Kiểm tra file \`%USERPROFILE%\\.gemini\\antigravity\\plugin_data\\mamnon-studio\\.env\`:
  - **Nếu đã tồn tại** (trường hợp cập nhật plugin): **GIỮ NGUYÊN**, không ghi đè.
  - **Nếu chưa tồn tại** (cài mới lần đầu): Hỏi người dùng **Email** và **Mật khẩu** tài khoản cô giáo đã đăng ký trên Web App MamNonStudio (\`https://tranviettiep.github.io/MamNonStudio/\`), sau đó tạo file \`.env\` tại \`%USERPROFILE%\\.gemini\\antigravity\\plugin_data\\mamnon-studio\\.env\` với nội dung:
    \`\`\`dotenv
    SUPABASE_URL=https://pfolsfadcmtbjnydvrpq.supabase.co
    SUPABASE_PUBLISHABLE_KEY=sb_publishable_hETO5FxXym8HbS7ulMMb1A_Z-Xvb6el
    MAMNON_TEACHER_EMAIL=<email_co_giao>
    MAMNON_TEACHER_PASSWORD=<mat_khau_co_giao>
    \`\`\`
  - Hoặc hướng dẫn người dùng chạy trực tiếp \`powershell -ExecutionPolicy Bypass -File .\\install.ps1\` để nhập mật khẩu ẩn trên màn hình.

## Bước 4: Kiểm tra & hoàn tất
- Xác nhận 3 tệp sau tồn tại trong \`%USERPROFILE%\\.gemini\\config\\plugins\\mamnon-studio\\\`:
  1. \`plugin.json\`
  2. \`dist\\server.mjs\`
  3. \`dist\\app.html\`
- Báo người dùng **Reload / khởi động lại Antigravity**, sau đó mở Side Pane bên phải và chọn **\`MamNonStudio (35 tuần)\`**.

## Cập nhật các phiên bản về sau
- Khi có bản cập nhật mới, Side Pane sẽ tự thông báo và có nút **Cập nhật ngay** (tải tự động từ \`${manifestUrl}\`, giữ nguyên file \`.env\` tài khoản).
`;
}

function createZipFromDir(stagingDir, zipPath) {
  if (process.platform === "win32") {
    const escapedSrc = path.join(stagingDir, "*").replace(/'/g, "''");
    const escapedDest = zipPath.replace(/'/g, "''");
    execFileSync(
      "powershell",
      [
        "-NoProfile",
        "-Command",
        `Compress-Archive -Path '${escapedSrc}' -DestinationPath '${escapedDest}' -CompressionLevel Optimal -Force`,
      ],
      { stdio: "inherit" },
    );
  } else {
    execFileSync("zip", ["-r", "-q", zipPath, "."], {
      cwd: stagingDir,
      stdio: "inherit",
    });
  }
}

async function packagePlugin(outDir, buildMeta, publicBaseUrl) {
  const absOutDir = path.resolve(rootDir, outDir);
  const stagingDir = path.join(absOutDir, "_staging_plugin");
  const zipFileName = "mamnon-studio-plugin.zip";
  const zipPath = path.join(absOutDir, zipFileName);
  const manifestUrl = `${publicBaseUrl.replace(/\/+$/, "")}/manifest.json`;
  const downloadUrl = `${publicBaseUrl.replace(/\/+$/, "")}/${zipFileName}`;

  await fs.mkdir(absOutDir, { recursive: true });
  await fs.rm(stagingDir, { recursive: true, force: true });
  await fs.rm(zipPath, { force: true });

  await copyDir(pluginDir, path.join(stagingDir, "mamnon-studio"), { excludeEnv: true });
  await fs.writeFile(path.join(stagingDir, "install.ps1"), buildInstallPs1(), "utf-8");
  await fs.writeFile(
    path.join(stagingDir, "INSTALL_FOR_AI.md"),
    buildInstallForAiMd(manifestUrl),
    "utf-8",
  );

  createZipFromDir(stagingDir, zipPath);
  await fs.rm(stagingDir, { recursive: true, force: true });

  const zipBuf = await fs.readFile(zipPath);
  const sha256 = crypto.createHash("sha256").update(zipBuf).digest("hex");

  const manifest = {
    name: "mamnon-studio",
    version: buildMeta.version,
    pluginCommit: buildMeta.pluginCommit,
    notes: buildMeta.notes,
    publishedAt: buildMeta.builtAt,
    fileName: zipFileName,
    sizeBytes: zipBuf.length,
    sha256,
    downloadUrl,
  };
  await fs.writeFile(
    path.join(absOutDir, "manifest.json"),
    `${JSON.stringify(manifest, null, 2)}\n`,
    "utf-8",
  );

  console.log(
    `[build-plugin] Packaged ${zipPath} (${(zipBuf.length / (1024 * 1024)).toFixed(2)} MB, sha256=${sha256.slice(0, 12)}...)`,
  );
}

function getArgValue(prefix) {
  const found = process.argv.find((a) => a.startsWith(prefix));
  return found ? found.slice(prefix.length) : null;
}

async function main() {
  const skipBuild = process.argv.includes("--skip-build");
  const packageOutDir = getArgValue("--package=");
  const publicBaseUrl = getArgValue("--public-base-url=") || DEFAULT_PUBLIC_BASE_URL;

  const pluginJson = JSON.parse(await fs.readFile(path.join(pluginDir, "plugin.json"), "utf-8"));
  const gitInfo = getGitPluginInfo();
  const buildMeta = {
    version: String(pluginJson.version || "2.0.0"),
    pluginCommit: gitInfo.pluginCommit,
    notes: gitInfo.notes,
    builtAt: new Date().toISOString(),
  };

  if (!skipBuild) {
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

    await fs.writeFile(buildMetaOut, `${JSON.stringify(buildMeta, null, 2)}\n`, "utf-8");

    const serverStat = await fs.stat(serverOut);
    console.log(
      `[build-plugin] Built v${buildMeta.version} (${buildMeta.pluginCommit}): app.html (${(stat.size / 1024).toFixed(1)} KB) & server.mjs (${(serverStat.size / 1024).toFixed(1)} KB)`,
    );
  } else {
    try {
      const existingMeta = JSON.parse(await fs.readFile(buildMetaOut, "utf-8"));
      Object.assign(buildMeta, existingMeta);
    } catch {
      await fs.writeFile(buildMetaOut, `${JSON.stringify(buildMeta, null, 2)}\n`, "utf-8");
    }
  }

  if (process.argv.includes("--install")) {
    const installDir = path.join(os.homedir(), ".gemini", "config", "plugins", "mamnon-studio");
    try {
      await fs.rm(installDir, { recursive: true, force: true });
    } catch {
      // Ignore locked handle on Windows and overwrite in place
    }
    await copyDir(pluginDir, installDir, { excludeEnv: true });
    console.log(`[build-plugin] Installed plugin to ${installDir}`);
  }

  if (packageOutDir) {
    await packagePlugin(packageOutDir, buildMeta, publicBaseUrl);
  }
}

main().catch((err) => {
  console.error("[build-plugin] Failed:", err);
  process.exit(1);
});
