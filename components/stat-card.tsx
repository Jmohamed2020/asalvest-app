import { cn } from "@/lib/utils";

export function StatCard({ label, value, sub, tone = "default" }: { label: string; value: React.ReactNode; sub?: React.ReactNode; tone?: "default" | "alert" | "good" }) {
  return (
    <div
      className={cn(
        "avoid-break rounded-xl border bg-white p-4 shadow-sm print:shadow-none",
        tone === "alert" ? "border-red-300 bg-red-50" : tone === "good" ? "border-emerald-200" : "border-slate-200",
      )}
    >
      <div className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</div>
      <div className={cn("mt-1 text-2xl font-bold", tone === "alert" ? "text-red-700" : "text-slate-900")}>{value}</div>
      {sub && <div className="mt-1 text-xs text-slate-500">{sub}</div>}
    </div>
  );
}

export function SectionTitle({ children }: { children: React.ReactNode }) {
  return <h2 className="mb-3 mt-6 text-sm font-semibold uppercase tracking-wide text-brand">{children}</h2>;
}
