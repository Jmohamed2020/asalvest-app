"use client";

import { useEffect, useMemo, useState } from "react";
import { RotateCcw, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/form";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/table";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { COST_SOURCES, EXPENSE_CATEGORIES, type Allocation, type CostSource } from "@/lib/domain/types";
import { addDays, careStatus, num, settingsOf, unallocatedExpenses } from "@/lib/domain/compute";
import { cn } from "@/lib/utils";
import { useApp, useRun } from "../context";
import { Empty, Section, Stat, Tick, TogglePill, kg, money, pct } from "../bits";

const ALLOC: { value: Allocation; label: string }[] = [
  { value: "shared", label: "Shared" },
  { value: "individual", label: "Individual" },
];

const TABS = [
  { key: "costs", label: "Cost schedule" },
  { key: "expenses", label: "Extra expenses" },
  { key: "care", label: "Daily care & weights" },
  { key: "estimator", label: "Live payout estimator" },
] as const;

export function EcosystemModule() {
  const [tab, setTab] = useState<(typeof TABS)[number]["key"]>("costs");
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {TABS.map((t) => (
          <button key={t.key} type="button" onClick={() => setTab(t.key)} className={cn("rounded-full border px-3 py-1.5 text-sm font-medium", tab === t.key ? "border-brand bg-brand text-white" : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50")}>
            {t.label}
          </button>
        ))}
      </div>
      {tab === "costs" && <CostSchedule />}
      {tab === "expenses" && <Expenses />}
      {tab === "care" && <Care />}
      {tab === "estimator" && <Estimator />}
    </div>
  );
}

/** Number input that saves when you leave the box or press Enter. */
export function CommitNumber({ value, onCommit, className, ariaLabel, step = "1", min = 0 }: { value: number | null; onCommit: (v: number | null) => void; className?: string; ariaLabel: string; step?: string; min?: number }) {
  const [v, setV] = useState(value == null ? "" : String(value));
  useEffect(() => setV(value == null ? "" : String(value)), [value]);
  const commit = () => {
    const n = v.trim() === "" ? null : Number(v);
    if (n !== value && (n == null || Number.isFinite(n))) onCommit(n);
  };
  return (
    <Input
      type="number" step={step} min={min} aria-label={ariaLabel} className={cn("h-9 w-24 tabular-nums", className)} value={v}
      onChange={(e) => setV(e.target.value)} onBlur={commit}
      onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); commit(); } }}
    />
  );
}

function CostSchedule() {
  const { ds, rows } = useApp();
  const run = useRun();
  const items = [...ds.cost_items].sort((a, b) => a.sort - b.sort);
  const active = rows.filter((r) => r.animal.status === "Active").length;
  const indiv = items.filter((i) => i.allocation === "individual").reduce((s, i) => s + i.rate_per_day, 0);
  const shared = items.filter((i) => i.allocation === "shared").reduce((s, i) => s + i.rate_per_day, 0);
  const total = indiv + shared;
  const perHeadNow = indiv + (active ? shared / active : shared);
  const bySource = COST_SOURCES.map((src) => ({ src, rate: items.filter((i) => i.source === src).reduce((s, i) => s + i.rate_per_day, 0) })).filter((x) => x.rate > 0);
  return (
    <Section
      title="Baseline cost schedule (KSh per day)"
      description={<>Change any rate and it updates every animal's cost and payout estimate. <b>Individual</b> = charged to every animal per day. <b>Shared</b> = one amount for the whole herd per day, split across the animals on feed that day.</>}
      actions={<Button size="sm" variant="outline" onClick={() => run({ type: "resetCostItems" })}><RotateCcw className="h-4 w-4" /> Reset to 300/day baseline</Button>}
    >
      <Table>
        <THead><TR><TH>#</TH><TH>Cost item</TH><TH>Source</TH><TH>KSh / day</TH><TH>Allocation</TH><TH className="text-right">90 days</TH><TH className="text-right">120 days</TH></TR></THead>
        <TBody>
          {items.map((it, i) => (
            <TR key={it.id}>
              <TD className="text-slate-500">{i + 1}</TD>
              <TD className="whitespace-normal font-medium">{it.name}</TD>
              <TD>
                <Select className="h-9 w-40" value={it.source} aria-label={`Source for ${it.name}`} onChange={(e) => run({ type: "updateCostItem", id: it.id, patch: { source: e.target.value as CostSource } }, { quiet: true })}>
                  {COST_SOURCES.map((s) => <option key={s}>{s}</option>)}
                </Select>
              </TD>
              <TD><CommitNumber ariaLabel={`Rate for ${it.name}`} value={it.rate_per_day} onCommit={(v) => run({ type: "updateCostItem", id: it.id, patch: { rate_per_day: v ?? 0 } }, { quiet: true })} /></TD>
              <TD><TogglePill value={it.allocation} options={ALLOC} onChange={(a) => run({ type: "updateCostItem", id: it.id, patch: { allocation: a } }, { quiet: true })} /></TD>
              <TD className="text-right tabular-nums">{money(it.rate_per_day * 90)}</TD>
              <TD className="text-right tabular-nums">{money(it.rate_per_day * 120)}</TD>
            </TR>
          ))}
          <TR className="bg-slate-50 font-semibold">
            <TD colSpan={3}>Total schedule</TD>
            <TD className="tabular-nums">{money(total)}</TD>
            <TD />
            <TD className="text-right tabular-nums">{money(total * 90)}</TD>
            <TD className="text-right tabular-nums">{money(total * 120)}</TD>
          </TR>
        </TBody>
      </Table>
      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Individual items, per head per day" value={money(indiv)} />
        <Stat label="Shared items, whole herd per day" value={money(shared)} hint={`split across ${active} active animal${active === 1 ? "" : "s"}`} />
        <Stat label="Cost per head per day right now" value={money(perHeadNow)} tone="brand" />
        <Stat label="By source" value={<span className="text-sm font-normal">{bySource.map((b) => `${b.src}: ${b.rate}`).join(" · ")}</span>} />
      </div>
    </Section>
  );
}

function Expenses() {
  const { ds, today, rows } = useApp();
  const run = useRun();
  const [f, setF] = useState({ expense_date: today, category: "Feed", description: "", amount: "", source: "Outside Cash" as CostSource, allocation: "shared" as Allocation, animal_id: "", ref: "" });
  const tags = new Map(ds.animals.map((a) => [a.id, a.tag]));
  const loose = new Set(unallocatedExpenses(ds, today).map((e) => e.id));
  const list = [...ds.expenses].sort((a, b) => b.expense_date.localeCompare(a.expense_date));
  const active = rows.filter((r) => r.animal.status === "Active");
  async function add(e: React.FormEvent) {
    e.preventDefault();
    const r = await run({ type: "addExpense", input: { ...f, amount: num(f.amount), animal_id: f.allocation === "individual" ? f.animal_id : null } });
    if (r.ok) setF({ ...f, description: "", amount: "", ref: "" });
  }
  return (
    <div className="space-y-4">
      <Section title="Log an extra expense" description="For costs outside the daily schedule (repairs, vet visits, a hay top-up). Shared costs are split between the animals on feed on that date.">
        <form onSubmit={add} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="Date"><Input type="date" max={today} value={f.expense_date} onChange={(e) => setF({ ...f, expense_date: e.target.value })} /></Field>
          <Field label="Category">
            <Select value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })}>{EXPENSE_CATEGORIES.map((c) => <option key={c}>{c}</option>)}</Select>
          </Field>
          <Field label="Description *" className="lg:col-span-2"><Input required value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} placeholder="e.g. Borehole pump repair" /></Field>
          <Field label="Amount KSh *"><Input required type="number" min={1} value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} /></Field>
          <Field label="Source">
            <Select value={f.source} onChange={(e) => setF({ ...f, source: e.target.value as CostSource })}>{COST_SOURCES.map((c) => <option key={c}>{c}</option>)}</Select>
          </Field>
          <Field label="Allocation">
            <div className="pt-1.5"><TogglePill value={f.allocation} options={ALLOC} onChange={(a) => setF({ ...f, allocation: a })} /></div>
          </Field>
          {f.allocation === "individual" ? (
            <Field label="Which animal?">
              <Select required value={f.animal_id} onChange={(e) => setF({ ...f, animal_id: e.target.value })}>
                <option value="">Choose…</option>
                {active.map((r) => <option key={r.animal.id} value={r.animal.id}>{r.animal.tag} · {r.member?.full_name}</option>)}
              </Select>
            </Field>
          ) : (
            <Field label="Receipt / M-Pesa ref"><Input value={f.ref} onChange={(e) => setF({ ...f, ref: e.target.value })} /></Field>
          )}
          <div className="flex items-end sm:col-span-2 lg:col-span-4"><Button type="submit">Add expense</Button></div>
        </form>
      </Section>
      <Section title={`Extra expenses (${list.length})`} description={`Total ${money(list.reduce((s, e) => s + e.amount, 0))}`}>
        {list.length === 0 ? <Empty>No extra expenses yet.</Empty> : (
          <Table>
            <THead><TR><TH>Date</TH><TH>Description</TH><TH>Category</TH><TH>Source</TH><TH>Allocation</TH><TH className="text-right">Amount</TH><TH /></TR></THead>
            <TBody>
              {list.map((e) => (
                <TR key={e.id}>
                  <TD>{e.expense_date}</TD>
                  <TD className="whitespace-normal">{e.description}{e.ref && <span className="ml-1 text-xs text-slate-500">({e.ref})</span>}{loose.has(e.id) && <Badge tone="amber" className="ml-2">no animals on feed that day</Badge>}</TD>
                  <TD>{e.category}</TD>
                  <TD>{e.source}</TD>
                  <TD>{e.allocation === "shared" ? <Badge tone="blue">Shared</Badge> : <Badge>Individual · {tags.get(e.animal_id ?? "") ?? "?"}</Badge>}</TD>
                  <TD className="text-right tabular-nums">{money(e.amount)}</TD>
                  <TD><Button size="icon" variant="ghost" aria-label="Delete expense" onClick={() => run({ type: "deleteExpense", id: e.id })}><Trash2 className="h-4 w-4" /></Button></TD>
                </TR>
              ))}
            </TBody>
          </Table>
        )}
      </Section>
    </div>
  );
}

function Care() {
  const { ds, today, rows } = useApp();
  const run = useRun();
  const [feedNote, setFeedNote] = useState<string | null>(null);
  const todayLog = ds.feed_logs.find((x) => x.log_date === today);
  const live = rows.filter((r) => r.animal.status !== "Sold");
  const [sel, setSel] = useState<string>(live[0]?.animal.id ?? rows[0]?.animal.id ?? "");
  const row = rows.find((r) => r.animal.id === sel) ?? live[0] ?? rows[0];
  const recent = Array.from({ length: 14 }, (_, i) => addDays(today, -i));
  const s = settingsOf(ds);
  const care = row ? careStatus(ds, row.animal, today) : null;
  const ro = row?.animal.status === "Sold";

  return (
    <div className="space-y-4">
      <Section title="Daily feeding" description="One tick per day for the whole feedlot.">
        <div className="flex flex-wrap items-end gap-3">
          <div>
            <div className="mb-1 text-sm font-medium text-slate-700">Today ({today}): feed done?</div>
            <TogglePill
              value={todayLog ? (todayLog.done ? "y" : "n") : ("" as string)}
              options={[{ value: "y", label: "Yes" }, { value: "n", label: "No" }]}
              onChange={(v) => run({ type: "setFeed", log_date: today, done: v === "y", notes: feedNote ?? todayLog?.notes ?? null }, { quiet: true })}
            />
          </div>
          <Field label="Notes" className="min-w-64 flex-1">
            <Input value={feedNote ?? todayLog?.notes ?? ""} onChange={(e) => setFeedNote(e.target.value)} placeholder="e.g. Fodder truck late" />
          </Field>
          <Button variant="outline" onClick={async () => { const r = await run({ type: "setFeed", log_date: today, done: todayLog?.done ?? true, notes: feedNote ?? "" }); if (r.ok) setFeedNote(null); }}>Save note</Button>
        </div>
        <div className="mt-4 flex flex-wrap gap-1.5">
          {recent.map((d) => {
            const l = ds.feed_logs.find((x) => x.log_date === d);
            return (
              <button
                key={d} type="button" title={`${d}${l?.notes ? ": " + l.notes : ""} (click to change)`}
                onClick={() => run({ type: "setFeed", log_date: d, done: !(l?.done ?? false) }, { quiet: true })}
                className={cn("flex w-11 flex-col items-center rounded-md border px-1 py-1 text-[11px]", l == null ? "border-slate-200 bg-white text-slate-400" : l.done ? "border-emerald-300 bg-emerald-50 text-emerald-800" : "border-red-300 bg-red-50 text-red-800")}
              >
                <span>{d.slice(8)}/{d.slice(5, 7)}</span>
                <span className="font-semibold">{l == null ? "–" : l.done ? "✓" : "✗"}</span>
              </button>
            );
          })}
        </div>
      </Section>

      {!row || !care ? <Empty>Register animals in Module 1 to record vaccines, weights and dipping.</Empty> : (
        <Section
          title="Animal care checklist"
          description="Tick vaccines and dips when done. Enter biweekly weights and tick Verified once checked on the scale."
          actions={
            <Select className="h-9 w-64" value={row.animal.id} onChange={(e) => setSel(e.target.value)} aria-label="Choose animal">
              {rows.map((r) => <option key={r.animal.id} value={r.animal.id}>{r.animal.tag} · {r.member?.full_name} · {r.animal.status}</option>)}
            </Select>
          }
        >
          <div className="mb-4 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
            <span className="font-semibold">{row.animal.tag}</span>
            <StatusBadge status={row.animal.status} />
            <span>{row.animal.breed} · {row.animal.stay_days}-day stay</span>
            <span>Day {row.days} of {row.animal.stay_days}</span>
            <span>Entry {kg(row.animal.entry_weight)} → latest {kg(row.weight.latest)} ({row.weight.gain >= 0 ? "+" : ""}{kg(row.weight.gain)})</span>
            <span className="flex items-center gap-2">Takaful
              <TogglePill disabled={ro} value={row.animal.takaful_status} options={[{ value: "Active", label: "Active" }, { value: "Inactive", label: "Inactive" }]} onChange={(t) => run({ type: "updateAnimal", id: row.animal.id, patch: { takaful_status: t } })} />
            </span>
            {care.overdue > 0 && <Badge tone="amber">{care.overdue} overdue task{care.overdue > 1 ? "s" : ""}</Badge>}
            {row.animal.status === "Active" && <DiedButton id={row.animal.id} tag={row.animal.tag} />}
            {row.animal.status === "Died" && <Button size="sm" variant="outline" onClick={() => run({ type: "updateAnimal", id: row.animal.id, patch: { status: "Active" } })}>Undo: mark active</Button>}
          </div>
          <div className="grid gap-5 lg:grid-cols-3">
            <div>
              <h3 className="mb-2 text-sm font-semibold">Vaccine schedule</h3>
              <ul className="space-y-2">
                {care.vaccines.map((v) => (
                  <li key={v.key} className="flex items-center justify-between gap-2">
                    <Tick disabled={ro} checked={!!v.done} label={<span>{v.label} <span className="text-xs text-slate-500">(day {v.day})</span></span>} onChange={(c) => run({ type: "setCare", animal_id: row.animal.id, kind: "vaccine", item: v.key, done: c }, { quiet: true })} />
                    {v.done ? <span className="text-xs text-slate-500">{v.done}</span> : v.due ? <Badge tone="amber">due</Badge> : null}
                  </li>
                ))}
              </ul>
              <h3 className="mb-2 mt-5 text-sm font-semibold">Monthly dipping / spray</h3>
              <ul className="space-y-2">
                {care.dips.map((d) => (
                  <li key={d.month} className="flex items-center justify-between gap-2">
                    <Tick disabled={ro} checked={!!d.done} label={`Month ${d.month}`} onChange={(c) => run({ type: "setCare", animal_id: row.animal.id, kind: "dip", item: String(d.month), done: c }, { quiet: true })} />
                    {d.done ? <span className="text-xs text-slate-500">{d.done}</span> : d.due ? <Badge tone="amber">due</Badge> : null}
                  </li>
                ))}
              </ul>
            </div>
            <div className="lg:col-span-2">
              <h3 className="mb-2 text-sm font-semibold">Biweekly weights</h3>
              <Table>
                <THead><TR><TH>Day</TH><TH>Target</TH><TH>Weight kg</TH><TH>Gain</TH><TH>Verified</TH></TR></THead>
                <TBody>
                  {care.weighs.map((w) => {
                    const target = row.animal.entry_weight + s.adg_assumption * w.day;
                    return (
                      <TR key={w.day} className={cn(!w.due && "opacity-60")}>
                        <TD>Day {w.day}{w.due && w.weight == null && <Badge tone="amber" className="ml-2">due</Badge>}</TD>
                        <TD className="tabular-nums text-slate-500">{kg(target, 0)}</TD>
                        <TD>
                          {ro ? <span className="tabular-nums">{kg(w.weight)}</span> : (
                            <CommitNumber ariaLabel={`Day ${w.day} weight`} step="0.5" value={w.weight} onCommit={(v) => run({ type: "saveWeight", animal_id: row.animal.id, day: w.day, weight_kg: v, verified: w.verified }, { quiet: true })} />
                          )}
                        </TD>
                        <TD className={cn("tabular-nums", w.weight != null && w.weight < target ? "text-amber-700" : "text-emerald-700")}>{w.weight != null ? `+${kg(w.weight - row.animal.entry_weight)}` : "–"}</TD>
                        <TD><Tick disabled={ro || w.weight == null} checked={w.verified} onChange={(c) => run({ type: "saveWeight", animal_id: row.animal.id, day: w.day, weight_kg: w.weight, verified: c }, { quiet: true })} /></TD>
                      </TR>
                    );
                  })}
                </TBody>
              </Table>
            </div>
          </div>
        </Section>
      )}
    </div>
  );
}

function DiedButton({ id, tag }: { id: string; tag: string }) {
  const run = useRun();
  const { today } = useApp();
  const [open, setOpen] = useState(false);
  const [date, setDate] = useState(today);
  if (!open) return <Button size="sm" variant="ghost" className="text-red-700" onClick={() => setOpen(true)}>Mark as died…</Button>;
  return (
    <span className="flex items-center gap-2 rounded-md border border-red-200 bg-red-50 px-2 py-1">
      <span className="text-xs text-red-800">Date {tag} died</span>
      <Input type="date" className="h-8 w-36" max={today} value={date} onChange={(e) => setDate(e.target.value)} />
      <Button size="sm" variant="destructive" onClick={async () => { await run({ type: "updateAnimal", id, patch: { status: "Died", exit_date: date } }); setOpen(false); }}>Confirm</Button>
      <Button size="sm" variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
    </span>
  );
}

function Estimator() {
  const { ds, rows } = useApp();
  const run = useRun();
  const s = settingsOf(ds);
  const active = useMemo(() => rows.filter((r) => r.animal.status === "Active"), [rows]);
  const t = active.reduce((a, r) => ({ cost: a.cost + r.cost.total, proj: a.proj + r.projectedCost, sale: a.sale + r.projectedSale, pay: a.pay + (r.settlement?.netPayout ?? 0), share: a.share + (r.settlement?.asalvestShare ?? 0) }), { cost: 0, proj: 0, sale: 0, pay: 0, share: 0 });
  return (
    <Section
      title="Live payout estimator"
      description="Projected exit weight = latest weight + daily gain × days left. Projected cost = cost so far + today's daily rate × days left. When costs go up, the member's estimated payout goes down."
    >
      <div className="mb-4 flex flex-wrap items-end gap-4">
        <Field label="Exit price (KSh per kg)"><CommitNumber ariaLabel="Exit price per kg" value={s.exit_price_per_kg} onCommit={(v) => v && run({ type: "updateSettings", patch: { exit_price_per_kg: v } })} className="w-28" /></Field>
        <Field label="Daily gain assumption (kg/day)"><CommitNumber ariaLabel="Daily gain" step="0.05" value={s.adg_assumption} onCommit={(v) => v != null && run({ type: "updateSettings", patch: { adg_assumption: v } })} className="w-28" /></Field>
        <div className="grid flex-1 gap-3 sm:grid-cols-3">
          <Stat label="Active animals" value={active.length} />
          <Stat label="Feedlot cost so far" value={money(t.cost)} />
          <Stat label="Est. member payouts at exit" value={money(t.pay)} tone="brand" hint={`ASALvest 30%: ${money(t.share)}`} />
        </div>
      </div>
      {active.length === 0 ? <Empty>No active animals.</Empty> : (
        <Table>
          <THead>
            <TR><TH>Tag</TH><TH>Member</TH><TH>Day</TH><TH>Latest kg</TH><TH>Proj. exit kg</TH><TH className="text-right">Proj. sale</TH><TH className="text-right">Cost so far</TH><TH className="text-right">Proj. total cost</TH><TH className="text-right">Proj. profit</TH><TH className="text-right">Member 70%</TH><TH className="text-right">Advance</TH><TH className="text-right">Est. payout</TH></TR>
          </THead>
          <TBody>
            {active.map((r) => (
              <TR key={r.animal.id}>
                <TD className="font-medium">{r.animal.tag}</TD>
                <TD>{r.member?.full_name}</TD>
                <TD>{r.days}/{r.animal.stay_days}</TD>
                <TD className="tabular-nums">{kg(r.weight.latest)}</TD>
                <TD className="tabular-nums">{kg(r.projectedExitWeight, 0)}</TD>
                <TD className="text-right tabular-nums">{money(r.projectedSale)}</TD>
                <TD className="text-right tabular-nums">{money(r.cost.total)}</TD>
                <TD className="text-right tabular-nums">{money(r.projectedCost)}</TD>
                <TD className={cn("text-right tabular-nums", (r.settlement?.profit ?? 0) < 0 && "text-red-700")}>{money(r.settlement?.profit)} <span className="text-xs text-slate-500">{pct(r.settlement?.profitPct)}</span></TD>
                <TD className="text-right tabular-nums">{money(r.settlement?.memberShare)}</TD>
                <TD className="text-right tabular-nums">{r.settlement?.advance ? `−${money(r.settlement.advance)}` : "–"}</TD>
                <TD className="text-right font-semibold tabular-nums text-brand">{money(r.settlement?.netPayout)}</TD>
              </TR>
            ))}
          </TBody>
        </Table>
      )}
    </Section>
  );
}
