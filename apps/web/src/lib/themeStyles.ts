import type { ThemeColorToken } from "@mamnonstudio/shared";

export interface ThemeVisualStyle {
  border: string;
  bg: string;
  headerBg: string;
  badgeBg: string;
  badgeText: string;
  ring: string;
  accentDot: string;
}

/**
 * Bảng màu tươi sáng, dịu mắt lấy cảm hứng từ cấu trúc thẻ 11 chủ đề mầm non.
 */
export const THEME_COLOR_STYLES: Record<ThemeColorToken, ThemeVisualStyle> = {
  orange: {
    border: "border-orange-300",
    bg: "bg-orange-50/70",
    headerBg: "bg-orange-50",
    badgeBg: "bg-orange-500",
    badgeText: "text-white",
    ring: "ring-orange-200",
    accentDot: "bg-orange-500",
  },
  sky: {
    border: "border-sky-300",
    bg: "bg-sky-50/70",
    headerBg: "bg-sky-50",
    badgeBg: "bg-sky-500",
    badgeText: "text-white",
    ring: "ring-sky-200",
    accentDot: "bg-sky-500",
  },
  pink: {
    border: "border-pink-300",
    bg: "bg-pink-50/70",
    headerBg: "bg-pink-50",
    badgeBg: "bg-pink-500",
    badgeText: "text-white",
    ring: "ring-pink-200",
    accentDot: "bg-pink-500",
  },
  violet: {
    border: "border-violet-300",
    bg: "bg-violet-50/70",
    headerBg: "bg-violet-50",
    badgeBg: "bg-violet-500",
    badgeText: "text-white",
    ring: "ring-violet-200",
    accentDot: "bg-violet-500",
  },
  emerald: {
    border: "border-emerald-300",
    bg: "bg-emerald-50/70",
    headerBg: "bg-emerald-50",
    badgeBg: "bg-emerald-500",
    badgeText: "text-white",
    ring: "ring-emerald-200",
    accentDot: "bg-emerald-500",
  },
  red: {
    border: "border-red-300",
    bg: "bg-red-50/70",
    headerBg: "bg-red-50",
    badgeBg: "bg-red-500",
    badgeText: "text-white",
    ring: "ring-red-200",
    accentDot: "bg-red-500",
  },
  green: {
    border: "border-green-300",
    bg: "bg-green-50/70",
    headerBg: "bg-green-50",
    badgeBg: "bg-green-600",
    badgeText: "text-white",
    ring: "ring-green-200",
    accentDot: "bg-green-600",
  },
  amber: {
    border: "border-amber-300",
    bg: "bg-amber-50/70",
    headerBg: "bg-amber-50",
    badgeBg: "bg-amber-500",
    badgeText: "text-white",
    ring: "ring-amber-200",
    accentDot: "bg-amber-500",
  },
  cyan: {
    border: "border-cyan-300",
    bg: "bg-cyan-50/70",
    headerBg: "bg-cyan-50",
    badgeBg: "bg-cyan-500",
    badgeText: "text-white",
    ring: "ring-cyan-200",
    accentDot: "bg-cyan-500",
  },
  rose: {
    border: "border-rose-300",
    bg: "bg-rose-50/70",
    headerBg: "bg-rose-50",
    badgeBg: "bg-rose-500",
    badgeText: "text-white",
    ring: "ring-rose-200",
    accentDot: "bg-rose-500",
  },
  teal: {
    border: "border-teal-300",
    bg: "bg-teal-50/70",
    headerBg: "bg-teal-50",
    badgeBg: "bg-teal-500",
    badgeText: "text-white",
    ring: "ring-teal-200",
    accentDot: "bg-teal-500",
  },
  slate: {
    border: "border-slate-300",
    bg: "bg-slate-50",
    headerBg: "bg-slate-100/70",
    badgeBg: "bg-slate-500",
    badgeText: "text-white",
    ring: "ring-slate-200",
    accentDot: "bg-slate-500",
  },
};

export function getThemeStyle(token?: string): ThemeVisualStyle {
  return THEME_COLOR_STYLES[(token as ThemeColorToken) || "amber"] ?? THEME_COLOR_STYLES.amber;
}
