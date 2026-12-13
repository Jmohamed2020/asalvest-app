"use client";

import { useMemo, useState } from "react";
import { BadgeCheck, TrendingUp, Undo2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/form";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/table";
import { addDays, costsByAnimal, num, settingsOf, settle, advanceOf, type Settlement } from "@/lib/domain/compute";
import { cn } from "@/lib/utils";
import { useApp, useRun } from "../context";
import { Empty, Section, Stat, money, pct, kg } from "../bits";
import type { CostLine } from "@/lib/domain/types";

export function SaleModule() {
  const { ds, today, rows } = useApp();
  const run = useRun();
  const s = settingsOf(ds);
  const active = rows.filter((r) => r.animal.status === "Active");
  const [sel, setSel] = useState("");
  const row = active.find((r) => r.animal.id === sel);
  const [form, setForm] = useState({ sell_price: "", sale_weight: "", mpesa_ref: "", sale_date: today });
  const [confirming, setConfirming] = useState(false);

  const choose = (id: string) => {
    setSel(id);
    setConfirming(false);
    const r = active.find((x) => x.animal.id === id);
    if (r) {
      const end = addDays(r.animal.entry_date, r.animal.stay_days);
      const date = end < today ? end : today;
      setForm({ sell_price: String(Math.round(r.projectedSale)), sale_weight: String(Math.round(r.projectedExitWeight)), mpesa_ref: "", sale_date: date });
    }
  };

  // Feedlot expense up to the chosen sale date (same calculation that is frozen at sale).
  const preview = useMemo(() => {
    if (!row) return null;
    const date = form.sale_date && form.sale_date >= row.animal.entry_date && form.sale_date <= today ? form.sale_date : today;
    const trial = structuredClone(ds);
    const a = trial.animals.find((x) => x.id === row.animal.id)!;
    a.status = "Sold";
    a.exit_date = date;
    const cost = costsByAnimal(trial, today).get(a.id)!;
    return { cost, settlement: settle(num(form.sell_price), row.animal.entry_value, cost.total, advanceOf(row.animal), s.member_share_pct) };
  }, [row, ds, form.sale_date, form.sell_price, today, s.member_share_pct]);

  async function confirm() {
    if (!row) return;
    const r = await run({ type: "settleSale", input: { animal_id: row.animal.id, sell_price: num(form.sell_price), sale_weight: num(form.sale_weight) || null, mpesa_ref: form.mpesa_ref, sale_date: form.sale_date } });
    if (r.ok) { setSel(""); setConfirming(false); }
  }

  const sold = rows.filter((r) => r.sale).sort((a, b) => (b.sale!.sale_date).localeCompare(a.sale!.sale_date));

  return (
    <div className="space-y-5">
      <Section title="Record a sale" description="Choose an active animal, enter what the buyer actually paid, and check the settlement before confirming.">
        {active.length === 0 ? <Empty>No active animals to sell.</Empty> : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <Field label="Animal" className="lg:col-span-2">
              <Select value={sel} onChange={(e) => choose(e.target.value)} aria-label="Animal to sell">
                <option value="">Choose an active animal…</option>
                {active.map((r) => <option key={r.animal.id} value={r.animal.id}>{r.animal.tag} · {r.member?.full_name} · day {r.days}/{r.animal.stay_days}</option>)}
              </Select>
            </Field>
            <Field label="Actual sell price KSh *" hint={row ? `Estimate at ${money(s.exit_price_per_kg)}/kg: ${money(row.projectedSale)}` : undefined}>
              <Input type="number" min={1} disabled={!row} value={form.sell_price} onChange={(e) => setForm({ ...form, sell_price: e.target.value })} aria-label="Actual sell price" />
            </Field>
            <Field label="M-Pesa ref">
              <Input disabled={!row} value={form.mpesa_ref} onChange={(e) => setForm({ ...form, mpesa_ref: e.target.value })} placeholder="e.g. QKD2H7Y8ZC" aria-label="M-Pesa ref" />
            </Field>
            <Field label="Sale date">
              <Input type="date" disabled={!row} max={today} value={form.sale_date} onChange={(e) => setForm({ ...form, sale_date: e.target.value })} />
            </Field>
            <Field label="Sale weight kg (optional)">
              <Input type="number" disabled={!row} value={form.sale_weight} onChange={(e) => setForm({ ...form, sale_weight: e.target.value })} />
            </Field>
          </div>
        )}
      </Section>

      {row && preview && (
        <div className="grid gap-5 lg:grid-cols-5">
          <Section className="lg:col-span-3" title={`Total feedlot expense for ${row.animal.tag}: ${money(preview.cost.total)}`} description="Itemised: schedule items for the days on feed, plus its share of extra expenses.">
            <CostTable lines={preview.cost.lines} total={preview.cost.total} />
          </Section>
          <div className="space-y-5 lg:col-span-2">
            <Section title="70 / 30 settlement">
              <SettlementTable st={preview.settlement} memberPct={s.member_share_pct} />
              <div className="mt-4">
                {!confirming ? (
                  <Button className="w-full" disabled={!(num(form.sell_price) > 0)} onClick={() => setConfirming(true)}>Settle sale…</Button>
                ) : (
                  <div className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm">
                    <p>Confirm: sell <b>{row.animal.tag}</b> for <b>{money(num(form.sell_price))}</b> and pay <b>{row.member?.full_name}</b> <b>{money(preview.settlement.netPayout)}</b>? The costs are locked in once settled.</p>
                    <div className="mt-3 flex gap-2">
                      <Button onClick={confirm}><BadgeCheck className="h-4 w-4" /> Yes, settle</Button>
                      <Button variant="ghost" onClick={() => setConfirming(false)}>Cancel</Button>
                    </div>
                  </div>
                )}
              </div>
            </Section>
            <WhatIf st={preview.settlement} />
          </div>
        </div>
      )}

      <Section title={`Completed sales (${sold.length})`}>
        {sold.length === 0 ? <Empty>No sales yet.</Empty> : (
          <Table>
            <THead><TR><TH>Tag</TH><TH>Member</TH><TH>Date</TH><TH>Weight</TH><TH className="text-right">Sold for</TH><TH className="text-right">Entry</TH><TH className="text-right">Feedlot cost</TH><TH className="text-right">Profit</TH><TH className="text-right">Member 70%</TH><TH className="text-right">ASALvest 30%</TH><TH className="text-right">Net payout</TH><TH>M-Pesa</TH><TH className="text-right">Uplift</TH><TH /></TR></THead>
            <TBody>
              {sold.map((r) => {
                const st = r.settlement!;
                return (
                  <TR key={r.animal.id}>
                    <TD className="font-medium">{r.animal.tag}</TD>
                    <TD>{r.member?.full_name}</TD>
                    <TD>{r.sale!.sale_date}</TD>
                    <TD className="tabular-nums">{kg(r.sale!.sale_weight)}</TD>
                    <TD className="text-right tabular-nums">{money(st.sellPrice)}</TD>
                    <TD className="text-right tabular-nums">{money(st.entryValue)}</TD>
                    <TD className="text-right tabular-nums">{money(st.feedlotExpense)}</TD>
                    <TD className={cn("text-right tabular-nums", st.profit < 0 && "text-red-700")}>{money(st.profit)}</TD>
                    <TD className="text-right tabular-nums">{money(st.memberShare)}</TD>
                    <TD className="text-right tabular-nums">{money(st.asalvestShare)}</TD>
                    <TD className="text-right font-semibold tabular-nums">{money(st.netPayout)}</TD>
                    <TD className="font-mono text-xs">{r.sale!.mpesa_ref ?? "–"}</TD>
                    <TD className="text-right tabular-nums text-emerald-700">{pct(st.whatIf.upliftPct)}</TD>
                    <TD><UndoSale id={r.animal.id} /></TD>
                  </TR>
                );
              })}
            </TBody>
          </Table>
        )}
      </Section>
    </div>
  );
}

function UndoSale({ id }: { id: string }) {
  const run = useRun();
  const [ask, setAsk] = useState(false);
  if (!ask) return <Button size="icon" variant="ghost" aria-label="Undo sale" title="Undo sale" onClick={() => setAsk(true)}><Undo2 className="h-4 w-4" /></Button>;
  return (
    <span className="flex gap-1">
      <Button size="sm" variant="destructive" onClick={() => run({ type: "undoSale", animal_id: id })}>Undo sale</Button>
      <Button size="sm" variant="ghost" onClick={() => setAsk(false)}>Keep</Button>
    </span>
  );
}

export function CostTable({ lines, total }: { lines: CostLine[]; total: number }) {
  return (
    <Table>
      <THead><TR><TH>Item</TH><TH>Source</TH><TH className="text-right">KSh</TH></TR></THead>
      <TBody>
        {lines.map((l, i) => (
          <TR key={i}><TD className="whitespace-normal">{l.label}</TD><TD className="text-slate-500">{l.source}</TD><TD className="text-right tabular-nums">{money(l.amount)}</TD></TR>
        ))}
        <TR className="bg-slate-50 font-semibold"><TD colSpan={2}>Total feedlot expense</TD><TD className="text-right tabular-nums">{money(total)}</TD></TR>
      </TBody>
    </Table>
  );
}

export function SettlementTable({ st, memberPct }: { st: Settlement; memberPct: number }) {
  const line = (label: React.ReactNode, v: React.ReactNode, cls?: string) => (
    <div className={cn("flex justify-between gap-3 py-1.5", cls)}><span>{label}</span><span className="tabular-nums">{v}</span></div>
  );
  return (
    <div className="divide-y divide-slate-100 text-sm">
      {line("Sell price", money(st.sellPrice))}
      {line("− Entry price value", money(st.entryValue))}
      {line("− Total feedlot expense", money(st.feedlotExpense))}
      {line(<b>Profit</b>, <b className={st.profit < 0 ? "text-red-700" : ""}>{money(st.profit)} ({pct(st.profitPct)})</b>)}
      {line(`Member share (${Math.round(memberPct * 100)}%)`, money(st.memberShare))}
      {line(`ASALvest share (${Math.round((1 - memberPct) * 100)}%)`, st.profit <= 0 ? "KSh 0 (no profit)" : money(st.asalvestShare))}
      {line("Entry price value", money(st.entryValue))}
      {line("− Advance already paid", st.advance ? `−${money(st.advance)}` : "KSh 0")}
      {line("+ Member share", money(st.memberShare))}
      {line(<b>Net cash payout due</b>, <b className="text-base text-brand">{money(st.netPayout)}</b>, "bg-brand-soft -mx-2 px-2 rounded")}
    </div>
  );
}

export function WhatIf({ st }: { st: Settlement }) {
  return (
    <div className="rounded-xl border border-emerald-200 bg-gradient-to-br from-emerald-50 to-white p-4 sm:p-5">
      <div className="mb-3 flex items-center gap-2 font-semibold text-emerald-900"><TrendingUp className="h-5 w-5" /> What if they had sold at the market on entry day?</div>
      <div className="grid grid-cols-2 gap-3">
        <Stat label="Sell at market on entry" value={money(st.whatIf.soldAtEntry)} />
        <Stat label="Total paid with ASALvest" value={money(st.whatIf.withAsalvest)} hint={st.advance ? `advance ${money(st.advance)} + payout ${money(st.netPayout)}` : undefined} tone="brand" />
      </div>
      <div className={cn("mt-3 rounded-lg px-3 py-2 text-center text-sm font-semibold", st.whatIf.gain >= 0 ? "bg-emerald-600 text-white" : "bg-red-600 text-white")}>
        {st.whatIf.gain >= 0 ? "+" : ""}{money(st.whatIf.gain)} more for the member · {pct(st.whatIf.upliftPct)} uplift
      </div>
    </div>
  );
}
