import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** Deterministic pleasant HSL hex color for a tag or gateway avatar. */
export function deterministicColor(name: string): string {
  let h = 2166136261;
  for (let i = 0; i < name.length; i++) {
    h ^= name.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const palette = [
    "#6366f1", // indigo
    "#8b5cf6", // violet
    "#0ea5e9", // sky
    "#14b8a6", // teal
    "#10b981", // emerald
    "#f59e0b", // amber
    "#f43f5e", // rose
    "#ec4899", // pink
  ];
  return palette[Math.abs(h) % palette.length];
}

export function initialsFor(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) return "?";
  const parts = trimmed.split(/[\s\-_]+/).filter(Boolean);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }
  return trimmed.slice(0, 2).toUpperCase();
}
