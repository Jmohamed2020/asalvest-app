"use client";

import { Download, Printer } from "lucide-react";
import { Button } from "@/components/ui/button";

export type CsvRow = Record<string, string | number | boolean | null | undefined>;

function toCsv(rows: CsvRow[]): string {
  if (!rows.length) return "";
  const headers = Object.keys(rows[0]);
  const esc = (v: unknown) => {
    const s = v == null ? "" : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [headers.join(","), ...rows.map((r) => headers.map((h) => esc(r[h])).join(","))].join("\r\n");
}

/** Downloads the given rows as a CSV file that opens directly in Excel. */
export function ExportCsvButton({ rows, filename, label = "Export to CSV" }: { rows: CsvRow[]; filename: string; label?: string }) {
  return (
    <Button
      variant="outline"
      size="sm"
      className="no-print"
      disabled={!rows.length}
      onClick={() => {
        // BOM so Excel reads KSh and names with accents correctly
        const blob = new Blob(["﻿" + toCsv(rows)], { type: "text/csv;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = filename.endsWith(".csv") ? filename : `${filename}.csv`;
        a.click();
        URL.revokeObjectURL(url);
      }}
    >
      <Download className="h-4 w-4" /> {label}
    </Button>
  );
}

export function PrintButton({ label = "Print / Save as PDF" }: { label?: string }) {
  return (
    <Button variant="outline" size="sm" className="no-print" onClick={() => window.print()}>
      <Printer className="h-4 w-4" /> {label}
    </Button>
  );
}
