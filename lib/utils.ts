import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const ksh = new Intl.NumberFormat("en-KE", { maximumFractionDigits: 0 });
export function fmtKsh(v: number | null | undefined): string {
  if (v == null || !Number.isFinite(v)) return "–";
  return `KSh ${ksh.format(Math.round(v))}`;
}
export function fmtNum(v: number | null | undefined, digits = 0): string {
  if (v == null || !Number.isFinite(v)) return "–";
  return new Intl.NumberFormat("en-KE", { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(v);
}
export function fmtPct(v: number | null | undefined, digits = 1): string {
  if (v == null || !Number.isFinite(v)) return "–";
  return `${(v * 100).toFixed(digits)}%`;
}
export function fmtDate(v: string | null | undefined): string {
  if (!v) return "–";
  const d = new Date(v.length === 10 ? v + "T00:00:00Z" : v);
  return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: v.length === 10 ? "UTC" : "Africa/Nairobi" });
}
export function fmtDateTime(v: string | null | undefined): string {
  if (!v) return "–";
  return new Date(v).toLocaleString("en-GB", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Africa/Nairobi" });
}
