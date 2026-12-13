"use client";

import { useState, useTransition } from "react";
import { Loader2, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/badge";
import { settlementWaterfall } from "@/lib/calc";
import { cn, fmtKsh } from "@/lib/utils";
import type { ActionResult } from "@/components/action-form";
import type { SaleInput } from "@/lib/sale-input";

export type SavePayout = (input: SaleInput) => Promise<ActionResult>;

export interface PayoutRow {
  animalId: string;
  cycleId: string;
  tag: string;
  owner: string;
  phone: string;
  coop: string;
  status: string;
  entryValue: number;
  paidAtEntry: boolean;
  advance: number;
  allocatedCosts: number;
  latestWeight: number;
  projectedSale: number;
  memberPct: number;
  asalvestPct: number;
  sale_date: string;
  final_sale_weight: string;
  sale_price: string;
  mpesa_ref: string;
  is_paid: boolean;
}

const cell = "h-8 rounded border border-slate-200 px-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-brand/40";

function Row({ r, today, savePayout }: { r: PayoutRow; today: string; savePayout: SavePayout }) {
  const init = { sale_date: r.sale_date, final_sale_weight: r.final_sale_weight, sale_price: r.sale_price, mpesa_ref: r.mpesa_ref, is_paid: r.is_paid };
  const [v, setV] = useState(init);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  const dirty = JSON.stringify(v) !== JSON.stringify(init);
  const price = parseFloat(v.sale_price);
  const w = Number.isFinite(price)
    ? settlementWaterfall({ salePrice: price, entryValue: r.entryValue, allocatedCosts: r.allocatedCosts, advance: r.advance, memberSharePct: r.memberPct, asalvestSharePct: r.asalvestPct })
    : null;
  const locked = r.is_paid && !dirty;

  return (
    <tr className={cn("align-top", r.is_paid && "bg-emerald-50/40")}>
      <td className="sticky left-0 bg-white px-3 py-2 font-semibold">{r.tag}<div><StatusBadge status={r.status} /></div></td>
      <td className="whitespace-nowrap px-3 py-2">{r.owner}<div className="text-xs text-slate-500">{r.phone} · {r.coop}</div></td>
      <td className="whitespace-nowrap px-3 py-2 text-right tabular-nums">{fmtKsh(r.entryValue)}</td>
      <td className="whitespace-nowrap px-3 py-2 text-center">{r.paidAtEntry ? <>Y<div className="text-xs text-slate-500">{fmtKsh(r.advance)}</div></> : "N"}</td>
      <td className="whitespace-nowrap px-3 py-2 text-right tabular-nums">{fmtKsh(r.allocatedCosts)}{r.is_paid && <Lock className="ml-1 inline h-3 w-3 text-slate-400" aria-label="Frozen at payment" />}</td>
      <td className="px-1 py-1">
        <input type="date" className={cn(cell, "w-36")} value={v.sale_date} onChange={(e) => setV({ ...v, sale_date: e.target.value })} />
      </td>
      <td className="px-1 py-1">
        <input inputMode="decimal" placeholder={String(r.latestWeight)} className={cn(cell, "w-20 text-right")} value={v.final_sale_weight} onChange={(e) => setV({ ...v, final_sale_weight: e.target.value })} />
      </td>
      <td className="px-1 py-1">
        <input inputMode="decimal" placeholder={String(Math.round(r.projectedSale))} className={cn(cell, "w-28 text-right")} value={v.sale_price}
          onChange={(e) => setV({ ...v, sale_price: e.target.value, sale_date: v.sale_date || (e.target.value ? today : "") })} />
      </td>
      <td className={cn("whitespace-nowrap px-3 py-2 text-right tabular-nums", w && w.grossProfit < 0 && "text-red-700")}>{w ? fmtKsh(w.grossProfit) : "–"}</td>
      <td className="whitespace-nowrap px-3 py-2 text-right tabular-nums">{w ? fmtKsh(w.memberShare) : "–"}</td>
      <td className="whitespace-nowrap px-3 py-2 text-right tabular-nums">{w ? fmtKsh(w.asalvestShare) : "–"}</td>
      <td className="whitespace-nowrap px-3 py-2 text-right font-semibold tabular-nums">{w ? fmtKsh(w.totalPayout) : "–"}</td>
      <td className="px-1 py-1">
        <input className={cn(cell, "w-28 uppercase")} value={v.mpesa_ref} onChange={(e) => setV({ ...v, mpesa_ref: e.target.value.toUpperCase() })} />
      </td>
      <td className="px-3 py-2 text-center">
        <input type="checkbox" className="h-4 w-4 accent-brand" checked={v.is_paid} onChange={(e) => setV({ ...v, is_paid: e.target.checked })} aria-label={`${r.tag} paid`} />
      </td>
      <td className="whitespace-nowrap px-2 py-1">
        {dirty && (
          <Button size="sm" disabled={pending} onClick={() => start(async () => {
            const res = await savePayout({ animalId: r.animalId, cycleId: r.cycleId, ...v });
            setMsg(res ? { ok: res.ok, text: res.message } : null);
          })}>
            {pending ? <Loader2 className="h-3 w-3 animate-spin" /> : "Save"}
          </Button>
        )}
        {locked && <span className="text-xs text-emerald-700">Paid</span>}
        {msg && <div className={cn("max-w-36 whitespace-normal text-xs", msg.ok ? "text-emerald-700" : "text-red-700")}>{msg.text}</div>}
      </td>
    </tr>
  );
}

export function PayoutTable({ rows, today, savePayout }: { rows: PayoutRow[]; today: string; savePayout: SavePayout }) {
  return (
    <div className="w-full overflow-x-auto rounded-lg border border-slate-200 bg-white">
      <table className="w-full text-sm">
        <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
          <tr>
            <th className="sticky left-0 bg-slate-50 px-3 py-2">Tag</th><th className="px-3 py-2">Owner</th>
            <th className="px-3 py-2 text-right">Entry value</th><th className="px-3 py-2">Paid at entry</th><th className="px-3 py-2 text-right">Allocated costs</th>
            <th className="px-1 py-2">Sale date</th><th className="px-1 py-2">Sale kg</th><th className="px-1 py-2">Sale price KSh</th>
            <th className="px-3 py-2 text-right">Gross profit</th><th className="px-3 py-2 text-right">Member share</th><th className="px-3 py-2 text-right">ASALvest share</th>
            <th className="px-3 py-2 text-right">Total payout</th><th className="px-1 py-2">M-Pesa ref</th><th className="px-3 py-2">Paid?</th><th></th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {rows.map((r) => <Row key={r.animalId + r.sale_price + r.is_paid + r.allocatedCosts} r={r} today={today} savePayout={savePayout} />)}
          {rows.length === 0 && <tr><td colSpan={15} className="py-6 text-center text-slate-500">No active or sold animals in this cycle.</td></tr>}
        </tbody>
      </table>
    </div>
  );
}
