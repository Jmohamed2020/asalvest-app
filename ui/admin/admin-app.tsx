"use client";

import { useState } from "react";
import { ClipboardList, FileBarChart, MessageSquare, Scale, Settings, Wheat } from "lucide-react";
import { totals } from "@/lib/domain/compute";
import { cn } from "@/lib/utils";
import { useApp } from "../context";
import { money } from "../bits";
import { IntakeModule } from "./intake";
import { EcosystemModule } from "./ecosystem";
import { SaleModule } from "./sale";
import { ReportsModule } from "./reports";
import { CrmModule } from "./crm";
import { SettingsModule } from "./settings";

export const MODULES = [
  { key: "intake", n: "1", label: "At-Entry Registration", icon: ClipboardList },
  { key: "feedlot", n: "2", label: "Inside the Feedlot", icon: Wheat },
  { key: "sale", n: "3", label: "Sale & 70/30 Settlement", icon: Scale },
  { key: "reports", n: "4", label: "Reports", icon: FileBarChart },
  { key: "sms", n: "5", label: "CRM & Bulk SMS", icon: MessageSquare },
  { key: "settings", n: "", label: "Settings", icon: Settings },
] as const;
export type ModuleKey = (typeof MODULES)[number]["key"];

export function AdminApp() {
  const [tab, setTab] = useState<ModuleKey>("intake");
  const { rows } = useApp();
  const t = totals(rows);
  return (
    <div className="space-y-4">
      <div className="no-print grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
        {[
          ["Members", String(new Set(rows.map((r) => r.animal.member_id)).size)],
          ["Active animals", String(t.active)],
          ["Sold / died", `${t.sold} / ${t.died}`],
          ["Feedlot cost so far", money(t.accruedCost)],
          ["Est. payouts (active)", money(t.estPayoutsActive)],
          ["ASALvest 30% earned", money(t.asalvestShare)],
        ].map(([l, v]) => (
          <div key={l} className="rounded-lg border border-slate-200 bg-white px-3 py-2">
            <div className="text-[11px] uppercase tracking-wide text-slate-500">{l}</div>
            <div className="font-semibold tabular-nums">{v}</div>
          </div>
        ))}
      </div>
      <nav className="no-print -mx-1 flex gap-1 overflow-x-auto px-1 pb-1" aria-label="Admin modules">
        {MODULES.map((m) => (
          <button
            key={m.key}
            type="button"
            onClick={() => setTab(m.key)}
            aria-current={tab === m.key ? "page" : undefined}
            className={cn("flex shrink-0 items-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium", tab === m.key ? "border-brand bg-brand text-white shadow-sm" : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50")}
          >
            <m.icon className="h-4 w-4" />
            {m.n && <span className={cn("rounded px-1 text-xs", tab === m.key ? "bg-white/20" : "bg-slate-100")}>{m.n}</span>}
            {m.label}
          </button>
        ))}
      </nav>
      {tab === "intake" && <IntakeModule />}
      {tab === "feedlot" && <EcosystemModule />}
      {tab === "sale" && <SaleModule />}
      {tab === "reports" && <ReportsModule />}
      {tab === "sms" && <CrmModule />}
      {tab === "settings" && <SettingsModule />}
    </div>
  );
}
