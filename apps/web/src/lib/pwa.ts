export type DevicePlatform = "ios" | "android" | "macos" | "windows" | "other";

export interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  readonly userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
  prompt(): Promise<void>;
}

export interface PwaState {
  platform: DevicePlatform;
  isStandalone: boolean;
  canNativeInstall: boolean;
  isSafari: boolean;
}

function detectPlatform(): { platform: DevicePlatform; isSafari: boolean } {
  if (typeof navigator === "undefined") {
    return { platform: "other", isSafari: false };
  }
  const ua = navigator.userAgent || "";
  const isIpadOs =
    navigator.platform === "MacIntel" &&
    typeof navigator.maxTouchPoints === "number" &&
    navigator.maxTouchPoints > 1;
  const isIos = /iPhone|iPad|iPod/i.test(ua) || isIpadOs;
  const isAndroid = /Android/i.test(ua);
  const isMac = !isIos && /Macintosh|Mac OS X/i.test(ua);
  const isWindows = /Windows/i.test(ua);
  const isSafari = /Safari/i.test(ua) && !/Chrome|CriOS|FxiOS|Edg|OPR/i.test(ua);

  const platform: DevicePlatform = isIos
    ? "ios"
    : isAndroid
      ? "android"
      : isMac
        ? "macos"
        : isWindows
          ? "windows"
          : "other";

  return { platform, isSafari };
}

function detectStandalone(): boolean {
  if (typeof window === "undefined") return false;
  const nav = window.navigator as Navigator & { standalone?: boolean };
  return (
    window.matchMedia?.("(display-mode: standalone)").matches ||
    window.matchMedia?.("(display-mode: window-controls-overlay)").matches ||
    nav.standalone === true
  );
}

class StudioPwaManager {
  private deferredPrompt: BeforeInstallPromptEvent | null = null;
  private state: PwaState;
  private listeners = new Set<(next: PwaState) => void>();

  constructor() {
    const { platform, isSafari } = detectPlatform();
    this.state = {
      platform,
      isSafari,
      isStandalone: detectStandalone(),
      canNativeInstall: false,
    };

    if (typeof window !== "undefined") {
      window.addEventListener("beforeinstallprompt", (e) => {
        e.preventDefault();
        this.deferredPrompt = e as BeforeInstallPromptEvent;
        this.update({ canNativeInstall: true });
      });

      window.addEventListener("appinstalled", () => {
        this.deferredPrompt = null;
        this.update({ isStandalone: true, canNativeInstall: false });
      });

      const mq = window.matchMedia?.("(display-mode: standalone)");
      mq?.addEventListener?.("change", (ev) => {
        this.update({ isStandalone: ev.matches });
      });
    }
  }

  private update(patch: Partial<PwaState>) {
    this.state = { ...this.state, ...patch };
    for (const cb of this.listeners) cb(this.state);
  }

  getState(): PwaState {
    return this.state;
  }

  subscribe(cb: (next: PwaState) => void): () => void {
    this.listeners.add(cb);
    return () => {
      this.listeners.delete(cb);
    };
  }

  async promptNativeInstall(): Promise<"accepted" | "dismissed" | "unavailable"> {
    if (!this.deferredPrompt) return "unavailable";
    try {
      await this.deferredPrompt.prompt();
      const choice = await this.deferredPrompt.userChoice;
      if (choice.outcome === "accepted") {
        this.deferredPrompt = null;
        this.update({ canNativeInstall: false });
      }
      return choice.outcome;
    } catch {
      return "unavailable";
    }
  }
}

export const studioPwa = new StudioPwaManager();

export function platformLabelVi(platform: DevicePlatform): string {
  switch (platform) {
    case "ios":
      return "iPhone / iPad (iOS)";
    case "android":
      return "Điện thoại / Máy tính bảng Android";
    case "macos":
      return "Máy tính macOS";
    case "windows":
      return "Máy tính Windows";
    default:
      return "Trình duyệt web";
  }
}
