"use client";

import { Check, Download, Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function Section({ title, description, actions, children, className }: { title: string; description?: React.ReactNode; actions?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={cn("avoid-break rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5 print:border-0 print:p-0 print:shadow-none", className)}>
      <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-slate-900">{title}</h2>
          {description && <p className="mt-0.5 text-sm text-slate-500">{description}</p>}
        </div>
        {actions && <div className="no-print flex flex-wrap gap-2">{actions}</div>}
      </div>
      {children}
    </section>
  );
}

export function Stat({ label, value, hint, tone }: { label: string; value: React.ReactNode; hint?: React.ReactNode; tone?: "good" | "bad" | "brand" }) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white px-3 py-2.5">
      <div className="text-xs text-slate-500">{label}</div>
      <div className={cn("text-lg font-semibold tabular-nums", tone === "good" && "text-emerald-700", tone === "bad" && "text-red-700", tone === "brand" && "text-brand")}>{value}</div>
      {hint && <div className="text-xs text-slate-500">{hint}</div>}
    </div>
  );
}

/** A small pill that flips between two values, e.g. Shared / Individual. */
export function TogglePill<T extends string>({ value, options, onChange, disabled }: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void; disabled?: boolean }) {
  return (
    <div className="inline-flex rounded-full border border-slate-300 bg-slate-100 p-0.5 text-xs">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          disabled={disabled}
          aria-pressed={value === o.value}
          onClick={() => value !== o.value && onChange(o.value)}
          className={cn("rounded-full px-2.5 py-1 font-medium transition", value === o.value ? "bg-brand text-white shadow-sm" : "text-slate-600 hover:text-slate-900")}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Tick({ checked, onChange, label, disabled, title }: { checked: boolean; onChange?: (v: boolean) => void; label?: React.ReactNode; disabled?: boolean; title?: string }) {
  return (
    <button
      type="button"
      title={title}
      disabled={disabled || !onChange}
      role="checkbox"
      aria-checked={checked}
      onClick={() => onChange?.(!checked)}
      className={cn("inline-flex items-center gap-1.5 text-sm", onChange ? "cursor-pointer" : "cursor-default")}
    >
      <span className={cn("flex h-5 w-5 items-center justify-center rounded border", checked ? "border-brand bg-brand text-white" : "border-slate-300 bg-white")}>
        {checked && <Check className="h-3.5 w-3.5" />}
      </span>
      {label}
    </button>
  );
}

export function Empty({ children }: { children: React.ReactNode }) {
  return <div className="rounded-lg border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500">{children}</div>;
}

export type CsvRow = Record<string, string | number | boolean | null | undefined>;
export function toCsv(rows: CsvRow[]): string {
  if (!rows.length) return "";
  const headers = Object.keys(rows[0]);
  const esc = (v: unknown) => {
    const s = v == null ? "" : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [headers.join(","), ...rows.map((r) => headers.map((h) => esc(r[h])).join(","))].join("\r\n");
}

export function CsvButton({ rows, filename }: { rows: CsvRow[]; filename: string }) {
  return (
    <Button
      variant="outline"
      size="sm"
      disabled={!rows.length}
      onClick={() => {
        const blob = new Blob(["﻿" + toCsv(rows)], { type: "text/csv;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `${filename}.csv`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      }}
    >
      <Download className="h-4 w-4" /> CSV
    </Button>
  );
}

export function PrintBtn() {
  return (
    <Button
      variant="outline"
      size="sm"
      onClick={() => {
        try {
          window.print();
        } catch {
          /* printing is blocked in some preview frames */
        }
      }}
    >
      <Printer className="h-4 w-4" /> Print / PDF
    </Button>
  );
}

export const money = (v: number | null | undefined) => (v == null || !Number.isFinite(v) ? "–" : `KSh ${Math.round(v).toLocaleString("en-KE")}`);
export const kg = (v: number | null | undefined, d = 1) => (v == null || !Number.isFinite(v) ? "–" : `${(Math.round(v * 10 ** d) / 10 ** d).toLocaleString("en-KE")} kg`);
export const pct = (v: number | null | undefined) => (v == null || !Number.isFinite(v) ? "–" : `${(v * 100).toFixed(1)}%`);
