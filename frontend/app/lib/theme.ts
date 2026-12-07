import type { ThemePref } from "@/types/catalog";

export interface AccentPreset {
  name: string;
  hex: string;
  hoverDark: string;
  hoverLight: string;
}

export const ACCENT_PRESETS: readonly AccentPreset[] = [
  { name: "Indigo", hex: "#6366f1", hoverDark: "#818cf8", hoverLight: "#4f46e5" },
  { name: "Violet", hex: "#8b5cf6", hoverDark: "#a78bfa", hoverLight: "#7c3aed" },
  { name: "Sky", hex: "#0ea5e9", hoverDark: "#38bdf8", hoverLight: "#0284c7" },
  { name: "Teal", hex: "#14b8a6", hoverDark: "#2dd4bf", hoverLight: "#0d9488" },
  { name: "Emerald", hex: "#10b981", hoverDark: "#34d399", hoverLight: "#059669" },
  { name: "Rose", hex: "#f43f5e", hoverDark: "#fb7185", hoverLight: "#e11d48" },
  { name: "Amber", hex: "#f59e0b", hoverDark: "#fbbf24", hoverLight: "#d97706" },
];

export function resolveEffectiveTheme(pref: ThemePref): "dark" | "light" {
  if (pref === "dark" || pref === "light") return pref;
  if (
    typeof window !== "undefined" &&
    window.matchMedia?.("(prefers-color-scheme: light)").matches
  ) {
    return "light";
  }
  return "dark";
}

export function applyThemeAndAccent(pref: ThemePref, accentHex: string) {
  if (typeof document === "undefined") return;
  const effective = resolveEffectiveTheme(pref);
  const root = document.documentElement;
  root.setAttribute("data-theme", effective);
  root.classList.toggle("dark", effective === "dark");
  root.classList.toggle("light", effective === "light");

  const preset = ACCENT_PRESETS.find(
    (p) => p.hex.toLowerCase() === accentHex.toLowerCase(),
  );
  const primary = preset ? preset.hex : accentHex || "#6366f1";
  const hover = preset
    ? effective === "dark"
      ? preset.hoverDark
      : preset.hoverLight
    : primary;
  root.style.setProperty("--accent-primary", primary);
  root.style.setProperty("--accent-primary-hover", hover);
}
