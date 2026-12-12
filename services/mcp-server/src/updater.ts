import crypto from "node:crypto";
import { execFile } from "node:child_process";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

export interface LocalPluginMeta {
  version: string;
  pluginCommit: string;
  builtAt?: string;
}

export interface RemotePluginManifest {
  name?: string;
  version: string;
  pluginCommit?: string;
  notes?: string;
  publishedAt?: string;
  sizeBytes?: number;
  sha256?: string;
  downloadUrl: string;
}

export interface PluginUpdateInfo {
  currentVersion: string;
  currentCommit: string;
  latestVersion: string;
  latestCommit: string;
  hasUpdate: boolean;
  notes?: string;
  publishedAt?: string;
  sizeBytes?: number;
}

export interface ApplyUpdateResult {
  updatedVersion: string;
  updatedCommit: string;
  message: string;
}

export function compareSemver(a: string, b: string): number {
  const parse = (v: string) =>
    v
      .replace(/^v/i, "")
      .split("-")[0]
      .split(".")
      .map((n) => Number.parseInt(n, 10) || 0);
  const pa = parse(a);
  const pb = parse(b);
  const len = Math.max(pa.length, pb.length, 3);
  for (let i = 0; i < len; i += 1) {
    const da = pa[i] ?? 0;
    const db = pb[i] ?? 0;
    if (da > db) return 1;
    if (da < db) return -1;
  }
  return 0;
}

export function isAllowedUpdateUrl(url: string): boolean {
  try {
    const u = new URL(url);
    if (u.protocol === "https:") return true;
    if (u.protocol === "http:" && (u.hostname === "127.0.0.1" || u.hostname === "localhost")) {
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

export function isUpdateAvailable(local: LocalPluginMeta, remote: RemotePluginManifest): boolean {
  if (!remote.version || !remote.downloadUrl || !isAllowedUpdateUrl(remote.downloadUrl)) {
    return false;
  }
  const cmp = compareSemver(remote.version, local.version || "0.0.0");
  if (cmp > 0) return true;
  if (cmp < 0) return false;

  const remoteCommit = (remote.pluginCommit || "").trim();
  const localCommit = (local.pluginCommit || "").trim();
  if (remoteCommit && remoteCommit !== "local" && localCommit && localCommit !== "local") {
    return remoteCommit !== localCommit;
  }
  return false;
}

export async function readLocalPluginMeta(pluginRoot: string): Promise<LocalPluginMeta> {
  let version = "2.0.0";
  let pluginCommit = "";
  let builtAt: string | undefined;

  try {
    const raw = await fs.readFile(path.join(pluginRoot, "plugin.json"), "utf-8");
    const parsed = JSON.parse(raw) as { version?: string };
    if (typeof parsed.version === "string" && parsed.version.trim()) {
      version = parsed.version.trim();
    }
  } catch {
    // Fallback default version
  }

  try {
    const raw = await fs.readFile(path.join(pluginRoot, "dist", "build-meta.json"), "utf-8");
    const parsed = JSON.parse(raw) as Partial<LocalPluginMeta>;
    if (typeof parsed.version === "string" && parsed.version.trim()) {
      version = parsed.version.trim();
    }
    if (typeof parsed.pluginCommit === "string") {
      pluginCommit = parsed.pluginCommit.trim();
    }
    if (typeof parsed.builtAt === "string") {
      builtAt = parsed.builtAt;
    }
  } catch {
    // Older installs may not have build-meta.json yet
  }

  return { version, pluginCommit, builtAt };
}

function appendCacheBust(url: string): string {
  const sep = url.includes("?") ? "&" : "?";
  return `${url}${sep}t=${Date.now()}`;
}

async function fetchJsonWithTimeout<T>(
  url: string,
  timeoutMs: number,
  fetchImpl: typeof fetch,
): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetchImpl(appendCacheBust(url), {
      cache: "no-store",
      signal: controller.signal,
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    return (await res.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}

export async function checkForPluginUpdate(options: {
  pluginRoot: string;
  manifestUrl: string;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
}): Promise<PluginUpdateInfo> {
  const { pluginRoot, manifestUrl, timeoutMs = 4000, fetchImpl = fetch } = options;
  const local = await readLocalPluginMeta(pluginRoot);

  if (!isAllowedUpdateUrl(manifestUrl)) {
    return {
      currentVersion: local.version,
      currentCommit: local.pluginCommit,
      latestVersion: local.version,
      latestCommit: local.pluginCommit,
      hasUpdate: false,
    };
  }

  try {
    const remote = await fetchJsonWithTimeout<RemotePluginManifest>(
      manifestUrl,
      timeoutMs,
      fetchImpl,
    );
    const hasUpdate = isUpdateAvailable(local, remote);
    return {
      currentVersion: local.version,
      currentCommit: local.pluginCommit,
      latestVersion: remote.version || local.version,
      latestCommit: remote.pluginCommit || "",
      hasUpdate,
      notes: remote.notes,
      publishedAt: remote.publishedAt,
      sizeBytes: remote.sizeBytes,
    };
  } catch {
    // Offline, 404 before first CI publish, or timeout: fail silently
    return {
      currentVersion: local.version,
      currentCommit: local.pluginCommit,
      latestVersion: local.version,
      latestCommit: local.pluginCommit,
      hasUpdate: false,
    };
  }
}

async function extractZip(zipPath: string, destDir: string): Promise<void> {
  await fs.mkdir(destDir, { recursive: true });
  if (process.platform === "win32") {
    const escapedSrc = zipPath.replace(/'/g, "''");
    const escapedDest = destDir.replace(/'/g, "''");
    await execFileAsync(
      "powershell",
      [
        "-NoProfile",
        "-Command",
        `Expand-Archive -Path '${escapedSrc}' -DestinationPath '${escapedDest}' -Force`,
      ],
      { timeout: 60_000 },
    );
  } else {
    await execFileAsync("unzip", ["-o", "-q", zipPath, "-d", destDir], { timeout: 60_000 });
  }
}

async function fileExists(p: string): Promise<boolean> {
  try {
    await fs.access(p);
    return true;
  } catch {
    return false;
  }
}

async function copyDirSafe(src: string, dest: string): Promise<void> {
  await fs.mkdir(dest, { recursive: true });
  const entries = await fs.readdir(src, { withFileTypes: true });
  for (const entry of entries) {
    if (entry.name.startsWith(".env")) continue;
    const s = path.join(src, entry.name);
    const d = path.join(dest, entry.name);
    if (entry.isDirectory()) {
      await copyDirSafe(s, d);
    } else {
      await fs.copyFile(s, d);
    }
  }
}

export async function applyPluginUpdate(options: {
  pluginRoot: string;
  manifestUrl: string;
  fetchImpl?: typeof fetch;
}): Promise<ApplyUpdateResult> {
  const { pluginRoot, manifestUrl, fetchImpl = fetch } = options;

  if (!isAllowedUpdateUrl(manifestUrl)) {
    throw new Error("Địa chỉ manifest cập nhật không hợp lệ.");
  }

  const remote = await fetchJsonWithTimeout<RemotePluginManifest>(manifestUrl, 10_000, fetchImpl);
  if (!remote.downloadUrl || !isAllowedUpdateUrl(remote.downloadUrl)) {
    throw new Error("Không tìm thấy đường dẫn tải bản cập nhật hợp lệ.");
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 90_000);
  let zipBuf: Buffer;
  try {
    const res = await fetchImpl(appendCacheBust(remote.downloadUrl), {
      cache: "no-store",
      signal: controller.signal,
    });
    if (!res.ok) {
      throw new Error(`Không tải được gói cập nhật (HTTP ${res.status}).`);
    }
    zipBuf = Buffer.from(await res.arrayBuffer());
  } finally {
    clearTimeout(timer);
  }

  if (remote.sha256) {
    const actualHash = crypto.createHash("sha256").update(zipBuf).digest("hex");
    if (actualHash.toLowerCase() !== remote.sha256.toLowerCase()) {
      throw new Error("Gói cập nhật tải về không khớp mã kiểm tra SHA-256. Vui lòng thử lại.");
    }
  }

  const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), "mamnon-plugin-update-"));
  try {
    const zipPath = path.join(tempDir, "plugin.zip");
    const extractDir = path.join(tempDir, "extracted");
    await fs.writeFile(zipPath, zipBuf);
    await extractZip(zipPath, extractDir);

    const nestedPluginDir = path.join(extractDir, "mamnon-studio");
    const sourcePluginDir = (await fileExists(path.join(nestedPluginDir, "plugin.json")))
      ? nestedPluginDir
      : extractDir;

    const requiredFiles = [
      path.join(sourcePluginDir, "plugin.json"),
      path.join(sourcePluginDir, "dist", "server.mjs"),
      path.join(sourcePluginDir, "dist", "app.html"),
    ];
    for (const reqFile of requiredFiles) {
      if (!(await fileExists(reqFile))) {
        throw new Error(`Gói cập nhật thiếu tệp bắt buộc: ${path.basename(reqFile)}`);
      }
    }

    await copyDirSafe(sourcePluginDir, pluginRoot);

    const updatedVersion = remote.version || "mới";
    const updatedCommit = remote.pluginCommit || "";
    const versionTag = updatedCommit ? `v${updatedVersion} (${updatedCommit})` : `v${updatedVersion}`;
    return {
      updatedVersion,
      updatedCommit,
      message: `Đã cập nhật MamNonStudio lên ${versionTag}! Hãy đóng và mở lại Side Pane (hoặc Reload Antigravity) để dùng bản mới.`,
    };
  } finally {
    await fs.rm(tempDir, { recursive: true, force: true }).catch(() => undefined);
  }
}
