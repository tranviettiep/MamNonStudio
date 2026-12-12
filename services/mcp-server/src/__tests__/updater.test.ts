import crypto from "node:crypto";
import { execFileSync } from "node:child_process";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { applyPluginUpdate, compareSemver, isUpdateAvailable } from "../updater.js";

describe("plugin updater", () => {
  it("compares semver and pluginCommit accurately", () => {
    expect(compareSemver("2.1.0", "2.0.9")).toBe(1);
    expect(compareSemver("2.0.0", "2.1.0")).toBe(-1);
    expect(compareSemver("2.1.0", "2.1.0")).toBe(0);

    const baseRemote = {
      version: "2.1.0",
      pluginCommit: "def5678",
      downloadUrl: "https://tranviettiep.github.io/MamNonStudio/plugin/mamnon-studio-plugin.zip",
    };

    expect(isUpdateAvailable({ version: "2.0.0", pluginCommit: "abc1234" }, baseRemote)).toBe(true);
    expect(isUpdateAvailable({ version: "2.2.0", pluginCommit: "abc1234" }, baseRemote)).toBe(false);
    expect(isUpdateAvailable({ version: "2.1.0", pluginCommit: "abc1234" }, baseRemote)).toBe(true);
    expect(isUpdateAvailable({ version: "2.1.0", pluginCommit: "def5678" }, baseRemote)).toBe(false);
    expect(
      isUpdateAvailable(
        { version: "2.0.0", pluginCommit: "abc1234" },
        { ...baseRemote, downloadUrl: "http://evil.example.com/plugin.zip" },
      ),
    ).toBe(false);
  });

  it("verifies SHA-256, extracts zip over pluginRoot, and preserves .env", async () => {
    const tmpRoot = await fs.mkdtemp(path.join(os.tmpdir(), "mamnon-updater-test-"));
    try {
      const targetRoot = path.join(tmpRoot, "installed-plugin");
      const staging = path.join(tmpRoot, "staging");
      const zipPath = path.join(tmpRoot, "mamnon-studio-plugin.zip");

      // Existing install with old version + local .env
      await fs.mkdir(path.join(targetRoot, "dist"), { recursive: true });
      await fs.writeFile(path.join(targetRoot, "plugin.json"), JSON.stringify({ name: "mamnon-studio", version: "2.0.0" }));
      await fs.writeFile(path.join(targetRoot, "dist", "app.html"), "<html>old</html>");
      await fs.writeFile(path.join(targetRoot, "dist", "server.mjs"), "// old");
      await fs.writeFile(path.join(targetRoot, ".env"), "KEEP_ME=1\n");

      // New release zip contents
      const newPluginDir = path.join(staging, "mamnon-studio");
      await fs.mkdir(path.join(newPluginDir, "dist"), { recursive: true });
      await fs.writeFile(path.join(newPluginDir, "plugin.json"), JSON.stringify({ name: "mamnon-studio", version: "2.1.0" }));
      await fs.writeFile(path.join(newPluginDir, "dist", "app.html"), "<html>new-modal</html>");
      await fs.writeFile(path.join(newPluginDir, "dist", "server.mjs"), "// new-server");
      await fs.writeFile(
        path.join(newPluginDir, "dist", "build-meta.json"),
        JSON.stringify({ version: "2.1.0", pluginCommit: "new1234" }),
      );

      if (process.platform === "win32") {
        execFileSync("powershell", [
          "-NoProfile",
          "-Command",
          `Compress-Archive -Path '${path.join(staging, "*").replace(/'/g, "''")}' -DestinationPath '${zipPath.replace(/'/g, "''")}' -Force`,
        ]);
      } else {
        execFileSync("zip", ["-r", "-q", zipPath, "."], { cwd: staging });
      }

      const zipBuf = await fs.readFile(zipPath);
      const validSha = crypto.createHash("sha256").update(zipBuf).digest("hex");

      const manifestUrl = "https://example.test/plugin/manifest.json";
      const downloadUrl = "https://example.test/plugin/mamnon-studio-plugin.zip";

      const makeMockFetch = (sha256: string): typeof fetch =>
        (async (input: string | URL | Request) => {
          const url = typeof input === "string" ? input : input.toString();
          if (url.startsWith(manifestUrl)) {
            return new Response(
              JSON.stringify({
                version: "2.1.0",
                pluginCommit: "new1234",
                sha256,
                downloadUrl,
              }),
              { status: 200, headers: { "Content-Type": "application/json" } },
            );
          }
          if (url.startsWith(downloadUrl)) {
            return new Response(new Uint8Array(zipBuf), { status: 200 });
          }
          return new Response("Not Found", { status: 404 });
        }) as typeof fetch;

      // Reject tampered SHA-256
      await expect(
        applyPluginUpdate({
          pluginRoot: targetRoot,
          manifestUrl,
          fetchImpl: makeMockFetch("0000000000000000000000000000000000000000000000000000000000000000"),
        }),
      ).rejects.toThrow(/SHA-256/);
      expect(await fs.readFile(path.join(targetRoot, "dist", "app.html"), "utf-8")).toBe("<html>old</html>");

      // Succeed with valid SHA-256
      const result = await applyPluginUpdate({
        pluginRoot: targetRoot,
        manifestUrl,
        fetchImpl: makeMockFetch(validSha),
      });
      expect(result.updatedVersion).toBe("2.1.0");
      expect(result.updatedCommit).toBe("new1234");
      expect(await fs.readFile(path.join(targetRoot, "dist", "app.html"), "utf-8")).toBe("<html>new-modal</html>");
      expect(await fs.readFile(path.join(targetRoot, "dist", "server.mjs"), "utf-8")).toBe("// new-server");
      expect(await fs.readFile(path.join(targetRoot, ".env"), "utf-8")).toBe("KEEP_ME=1\n");
    } finally {
      await fs.rm(tmpRoot, { recursive: true, force: true });
    }
  });
});
