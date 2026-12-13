import * as React from "react";
import { cn } from "@/lib/utils";

const tones = {
  default: "bg-slate-100 text-slate-700",
  green: "bg-emerald-100 text-emerald-800",
  blue: "bg-sky-100 text-sky-800",
  red: "bg-red-100 text-red-800",
  amber: "bg-amber-100 text-amber-800",
};

export function Badge({ tone = "default", className, ...props }: React.HTMLAttributes<HTMLSpanElement> & { tone?: keyof typeof tones }) {
  return <span className={cn("inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium", tones[tone], className)} {...props} />;
}

export function StatusBadge({ status }: { status: string }) {
  const tone = status === "Active" ? "green" : status === "Sold" ? "blue" : status === "Died" ? "red" : "default";
  return <Badge tone={tone}>{status}</Badge>;
}
