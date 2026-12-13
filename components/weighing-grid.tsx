"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { Check, Loader2 } from "lucide-react";
import { StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { WEIGH_DAYS } from "@/lib/calc";
import { cn, fmtKsh, fmtNum } from "@/lib/utils";
import type { ActionResult } from "@/components/action-form";

export type SaveWeights = (animalId: string, entryDate: string, values: Record<number, string>) => Promise<ActionResult>;

export interface GridRow {
  id: string;
  tag_id: string;
  owner: string;
  coop: string;
  cycle: string;
  status: string;
  sex_class: string;
  entry_date: string;
  entry_weight: number;
  weights: Record<number, number>;
  latestWeight: number;
  totalGain: number;
  adg: number | null;
  targetAdg: number;
  projectedSale: number;
}

function GridRowView({ r, showCycle, saveWeights }: { r: GridRow; showCycle: boolean; saveWeights: SaveWeights }) {
  const initial = Object.fromEntries(WEIGH_DAYS.map((d) => [d, r.weights[d] != null ? String(r.weights[d]) : ""]));
  const [vals, setVals] = useState<Record<number, string>>(initial);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  const dirty = WEIGH_DAYS.some((d) => vals[d] !== initial[d]);
  const path = usePathname();
  const params = useSearchParams();
  const link = new URLSearchParams(params.toString());
  link.set("tag", r.tag_id);

  return (
    <tr className="hover:bg-slate-50/60">
      <td className="sticky left-0 z-10 whitespace-nowrap bg-white px-3 py-2">
        <Link href={`${path}?${link.toString()}`} scroll={false} className="font-semibold text-brand underline-offset-2 hover:underline">
          {r.tag_id}
        </Link>
      </td>
      <td className="whitespace-nowrap px-3 py-2">
        {r.owner}
        <div className="text-xs text-slate-500">{r.coop}{showCycle ? ` · ${r.cycle}` : ""}</div>
      </td>
      <td className="px-3 py-2"><StatusBadge status={r.status} /></td>
      <td className="px-3 py-2 text-right tabular-nums">{fmtNum(r.entry_weight)}</td>
      {WEIGH_DAYS.map((d) => (
        <td key={d} className="px-1 py-1">
          <input
            inputMode="decimal"
            aria-label={`${r.tag_id} day ${d} weight`}
            value={vals[d]}
            disabled={r.status === "Died"}
            onChange={(e) => { setVals({ ...vals, [d]: e.target.value }); setMsg(null); }}
            className={cn(
              "h-8 w-16 rounded border px-1.5 text-right text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-brand/40",
              vals[d] !== initial[d] ? "border-amber-400 bg-amber-50" : "border-slate-200",
            )}
          />
        </td>
      ))}
      <td className="px-3 py-2 text-right font-medium tabular-nums">{fmtNum(r.latestWeight)}</td>
      <td className="px-3 py-2 text-right tabular-nums">{fmtNum(r.totalGain)}</td>
      <td className={cn("px-3 py-2 text-right tabular-nums", r.adg != null && r.adg < r.targetAdg && "text-red-700")}>
        {r.adg != null ? fmtNum(r.adg, 2) : "–"}
      </td>
      <td className="whitespace-nowrap px-3 py-2 text-right tabular-nums">{fmtKsh(r.projectedSale)}</td>
      <td className="whitespace-nowrap px-2 py-1">
        {dirty ? (
          <Button
            size="sm"
            disabled={pending}
            onClick={() =>
              start(async () => {
                const res = await saveWeights(r.id, r.entry_date, vals);
                setMsg(res ? { ok: res.ok, text: res.message } : null);
              })
            }
          >
            {pending ? <Loader2 className="h-3 w-3 animate-spin" /> : "Save"}
          </Button>
        ) : msg?.ok ? (
          <Check className="h-4 w-4 text-emerald-600" />
        ) : null}
        {msg && !msg.ok && <div className="max-w-40 whitespace-normal text-xs text-red-700">{msg.text}</div>}
      </td>
    </tr>
  );
}

export function WeighingGrid({ rows, showCycle, saveWeights }: { rows: GridRow[]; showCycle: boolean; saveWeights: SaveWeights }) {
  return (
    <div className="w-full overflow-x-auto rounded-lg border border-slate-200 bg-white">
      <table className="w-full text-sm">
        <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
          <tr>
            <th className="sticky left-0 z-10 bg-slate-50 px-3 py-2">Tag</th>
            <th className="px-3 py-2">Owner</th>
            <th className="px-3 py-2">Status</th>
            <th className="px-3 py-2 text-right">Entry kg</th>
            {WEIGH_DAYS.map((d) => <th key={d} className="px-1 py-2 text-center">Day {d}</th>)}
            <th className="px-3 py-2 text-right">Latest kg</th>
            <th className="px-3 py-2 text-right">Gain kg</th>
            <th className="px-3 py-2 text-right">ADG</th>
            <th className="px-3 py-2 text-right">Projected sale</th>
            <th className="px-2 py-2"></th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {rows.map((r) => <GridRowView key={r.id + JSON.stringify(r.weights)} r={r} showCycle={showCycle} saveWeights={saveWeights} />)}
          {rows.length === 0 && (
            <tr><td colSpan={15} className="py-6 text-center text-slate-500">No animals match these filters.</td></tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
