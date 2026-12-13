"use client";

import { useMemo, useState } from "react";
import { Select } from "@/components/ui/form";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/table";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { SimpleBarChart } from "@/components/charts";
import { CATEGORIES, COST_SOURCES } from "@/lib/domain/types";
import { careStatus, feedStatus, totals, unallocatedExpenses, type HerdRow } from "@/lib/domain/compute";
import { cn } from "@/lib/utils";
import { useApp } from "../context";
import { CsvButton, Empty, PrintBtn, Section, Stat, kg, money, pct, type CsvRow } from "../bits";
import { CostTable, SettlementTable, WhatIf } from "./sale";

const TABS = [
  { key: "statement", label: "Member statement" },
  { key: "pnl", label: "P&L" },
  { key: "cost", label: "Cost analysis" },
  { key: "herd", label: "Herd & Takaful" },
  { key: "cohort", label: "Cohort & gender / youth impact" },
] as const;

export function ReportsModule() {
  const [tab, setTab] = useState<(typeof TABS)[number]["key"]>("statement");
  const { mode } = useApp();
  return (
    <div className="space-y-4">
      <div className="no-print flex flex-wrap items-center gap-2">
        {TABS.map((t) => (
          <button key={t.key} type="button" onClick={() => setTab(t.key)} className={cn("rounded-full border px-3 py-1.5 text-sm font-medium", tab === t.key ? "border-brand bg-brand text-white" : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50")}>{t.label}</button>
        ))}
        {mode === "sandbox" && <span className="text-xs text-slate-500">Tip: if Print or CSV does nothing in this preview window, open the app in its own browser tab.</span>}
      </div>
      {tab === "statement" && <Statement />}
      {tab === "pnl" && <Pnl />}
      {tab === "cost" && <CostAnalysis />}
      {tab === "herd" && <Herd />}
      {tab === "cohort" && <Cohort />}
    </div>
  );
}

function ReportTitle({ title, sub }: { title: string; sub?: string }) {
  const { today } = useApp();
  return (
    <div className="mb-4 flex items-end justify-between border-b border-slate-200 pb-3">
      <div>
        <div className="text-xs font-semibold uppercase tracking-wider text-brand">ASALvest · Garissa feedlot</div>
        <h1 className="text-xl font-bold text-slate-900">{title}</h1>
        {sub && <p className="text-sm text-slate-500">{sub}</p>}
      </div>
      <div className="text-right text-xs text-slate-500">Printed {today}</div>
    </div>
  );
}

function Statement() {
  const { ds, today, rows } = useApp();
  const [memberId, setMemberId] = useState(ds.members[0]?.id ?? "");
  const m = ds.members.find((x) => x.id === memberId) ?? ds.members[0];
  if (!m) return <Empty>No members yet.</Empty>;
  const mine = rows.filter((r) => r.animal.member_id === m.id);
  const feed = feedStatus(ds, today, 14);
  const sum = mine.reduce((a, r) => ({ entry: a.entry + r.animal.entry_value, adv: a.adv + (r.settlement?.advance ?? 0), paid: a.paid + (r.sale ? r.settlement!.netPayout : 0), est: a.est + (r.animal.status === "Active" ? r.settlement?.netPayout ?? 0 : 0) }), { entry: 0, adv: 0, paid: 0, est: 0 });
  const csv: CsvRow[] = mine.flatMap((r) => [
    ...r.cost.lines.map((l) => ({ member: m.full_name, tag: r.animal.tag, type: "cost", item: l.label, source: l.source, amount: l.amount })),
    { member: m.full_name, tag: r.animal.tag, type: r.sale ? "settled payout" : "estimated payout", item: r.sale?.mpesa_ref ?? "", source: "", amount: r.settlement?.netPayout ?? 0 },
  ]);
  return (
    <Section
      title="Consolidated member statement"
      description="All of a member's animals on one page: weights, care, itemised cost deductions and payouts."
      actions={<>
        <Select className="h-9 w-56" value={m.id} onChange={(e) => setMemberId(e.target.value)} aria-label="Member">{ds.members.map((x) => <option key={x.id} value={x.id}>{x.full_name}</option>)}</Select>
        <PrintBtn /><CsvButton rows={csv} filename={`statement-${m.full_name.replace(/\s+/g, "-").toLowerCase()}`} />
      </>}
    >
      <ReportTitle title={`Member statement: ${m.full_name}`} sub={`${m.phone} · ID ${m.national_id ?? "–"} · ${m.town ?? ""} ${m.county} · ${m.coop_name ?? "No co-op"} · ${m.categories.join(", ")}`} />
      <div className="mb-5 grid gap-3 sm:grid-cols-4">
        <Stat label="Animals" value={mine.length} hint={`${mine.filter((r) => r.animal.status === "Active").length} active · ${mine.filter((r) => r.sale).length} sold`} />
        <Stat label="Entry value" value={money(sum.entry)} hint={`advances paid ${money(sum.adv)}`} />
        <Stat label="Paid out (settled)" value={money(sum.paid)} tone="good" />
        <Stat label="Estimated still to pay" value={money(sum.est)} tone="brand" />
      </div>
      {mine.map((r) => <AnimalBlock key={r.animal.id} r={r} />)}
      <div className="avoid-break mt-4">
        <h3 className="mb-1 text-sm font-semibold">Feedlot daily feeding (last 14 days)</h3>
        <div className="flex flex-wrap gap-1 text-xs">
          {feed.map((f) => <span key={f.date} className={cn("rounded px-1.5 py-0.5", f.done == null ? "bg-slate-100 text-slate-400" : f.done ? "bg-emerald-100 text-emerald-800" : "bg-red-100 text-red-800")}>{f.date.slice(5)} {f.done == null ? "–" : f.done ? "✓" : "✗"}</span>)}
        </div>
      </div>
    </Section>
  );
}

function AnimalBlock({ r }: { r: HerdRow }) {
  const { ds, today } = useApp();
  const care = careStatus(ds, r.animal, today);
  const st = r.settlement;
  return (
    <div className="avoid-break mb-5 rounded-lg border border-slate-200 p-3 sm:p-4">
      <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
        <span className="text-base font-semibold">{r.animal.tag}</span>
        <StatusBadge status={r.animal.status} />
        <span>{r.animal.breed}</span>
        <span>Entered {r.animal.entry_date} · {r.animal.stay_days}-day stay · day {r.days}</span>
        <Badge tone={r.animal.takaful_status === "Active" ? "green" : "default"}>Takaful {r.animal.takaful_status}</Badge>
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        <div>
          <h4 className="mb-1 text-xs font-semibold uppercase text-slate-500">Weights</h4>
          <table className="w-full text-sm">
            <tbody>
              <tr><td className="py-0.5">Entry</td><td className="text-right tabular-nums">{kg(r.animal.entry_weight)}</td><td /></tr>
              {care.weighs.filter((w) => w.weight != null).map((w) => (
                <tr key={w.day}><td className="py-0.5">Day {w.day}</td><td className="text-right tabular-nums">{kg(w.weight)}</td><td className="pl-2 text-xs text-slate-500">{w.verified ? "✓ verified" : "unverified"}</td></tr>
              ))}
              {r.sale?.sale_weight && <tr><td className="py-0.5">At sale</td><td className="text-right tabular-nums">{kg(r.sale.sale_weight)}</td><td /></tr>}
              <tr className="font-medium"><td className="py-0.5">Gain</td><td className="text-right tabular-nums">{kg(r.weight.gain)}</td><td className="pl-2 text-xs text-slate-500">{r.weight.adg != null ? `${r.weight.adg.toFixed(2)} kg/day` : ""}</td></tr>
            </tbody>
          </table>
          <h4 className="mb-1 mt-3 text-xs font-semibold uppercase text-slate-500">Care</h4>
          <ul className="space-y-0.5 text-sm">
            {care.vaccines.map((v) => <li key={v.key}>{v.done ? "✓" : v.due ? "✗" : "○"} {v.label} {v.done && <span className="text-xs text-slate-500">{v.done}</span>}</li>)}
            <li>Dipping: {care.dips.map((d) => `M${d.month} ${d.done ? "✓" : d.due ? "✗" : "○"}`).join("  ")}</li>
          </ul>
        </div>
        <div>
          <h4 className="mb-1 text-xs font-semibold uppercase text-slate-500">Cost deductions {r.sale ? "(final)" : "(so far)"}</h4>
          <CostTable lines={r.cost.lines} total={r.cost.total} />
        </div>
        <div>
          <h4 className="mb-1 text-xs font-semibold uppercase text-slate-500">{r.sale ? `Settled ${r.sale.sale_date} · M-Pesa ${r.sale.mpesa_ref ?? "–"}` : r.animal.status === "Active" ? "Projected at exit" : "No payout"}</h4>
          {st ? <SettlementTable st={st} memberPct={ds.settings[0].member_share_pct} /> : <p className="text-sm text-slate-500">Died {r.animal.exit_date}.{r.animal.takaful_status === "Active" ? " Covered by Takaful." : ""}</p>}
          {st && r.sale && <div className="mt-3"><WhatIf st={st} /></div>}
        </div>
      </div>
    </div>
  );
}

function Pnl() {
  const { ds, today, rows } = useApp();
  const sold = rows.filter((r) => r.sale);
  const t = totals(rows);
  const share = sold.reduce((s, r) => s + r.settlement!.asalvestShare, 0);
  const recovered = sold.reduce((s, r) => s + r.settlement!.costRecovery, 0);
  const soldCost = sold.reduce((s, r) => s + r.sale!.feedlot_expense, 0);
  const diedCost = rows.filter((r) => r.animal.status === "Died").reduce((s, r) => s + r.cost.total, 0);
  const loose = unallocatedExpenses(ds, today).reduce((s, e) => s + e.amount, 0);
  const lossesAbsorbed = sold.reduce((s, r) => s + Math.min(0, r.settlement!.profit), 0);
  const revenue = share + recovered;
  const opex = soldCost + diedCost + loose;
  const net = revenue - opex;
  const wip = rows.filter((r) => r.animal.status === "Active").reduce((s, r) => s + r.cost.total, 0);
  const csv: CsvRow[] = [
    { line: "ASALvest 30% profit share", amount: share },
    { line: "Recovered feedlot service fees", amount: recovered },
    { line: "Total revenue", amount: revenue },
    { line: "Feedlot costs of sold animals", amount: -soldCost },
    { line: "Costs of animals that died", amount: -diedCost },
    { line: "Expenses with no animal on feed", amount: -loose },
    { line: "Net result", amount: net },
    { line: "Costs carried on active animals (recovered at sale)", amount: wip },
  ];
  const L = ({ label, v, b, neg }: { label: string; v: number; b?: boolean; neg?: boolean }) => (
    <TR className={cn(b && "bg-slate-50 font-semibold")}><TD className="whitespace-normal">{label}</TD><TD className={cn("text-right tabular-nums", v < 0 && "text-red-700")}>{neg ? `(${money(Math.abs(v))})` : money(v)}</TD></TR>
  );
  return (
    <Section title="Profit & loss" description="Realised on sold animals. Costs on active animals are shown separately because they are recovered when the animal sells." actions={<><PrintBtn /><CsvButton rows={csv} filename="asalvest-pnl" /></>}>
      <ReportTitle title="ASALvest profit & loss" sub={`${t.sold} sold · ${t.active} active · ${t.died} died`} />
      <div className="mb-4 grid gap-3 sm:grid-cols-4">
        <Stat label="Revenue" value={money(revenue)} />
        <Stat label="Operating expenses" value={money(opex)} />
        <Stat label="Net result" value={money(net)} tone={net >= 0 ? "good" : "bad"} />
        <Stat label="Costs carried on active animals" value={money(wip)} hint="recovered at sale" />
      </div>
      <Table>
        <THead><TR><TH>Line</TH><TH className="text-right">KSh</TH></TR></THead>
        <TBody>
          <L label="ASALvest 30% profit share" v={share} />
          <L label="Recovered feedlot service fees (paid back from sale proceeds)" v={recovered} />
          <L label="Total revenue" v={revenue} b />
          <L label="Feedlot costs of sold animals" v={soldCost} neg />
          <L label="Costs of animals that died" v={diedCost} neg />
          <L label="Shared expenses with no animal on feed" v={loose} neg />
          <L label="Total operating expenses" v={opex} b neg />
          <L label="Net result" v={net} b />
        </TBody>
      </Table>
      {lossesAbsorbed < 0 && <p className="mt-3 text-sm text-amber-800">Includes {money(Math.abs(lossesAbsorbed))} of sale losses absorbed by ASALvest (members still receive their full entry value).</p>}
    </Section>
  );
}

function CostAnalysis() {
  const { rows } = useApp();
  const t = totals(rows);
  const lines = rows.flatMap((r) => r.cost.lines);
  const bySource = COST_SOURCES.map((s) => ({ source: s, amount: lines.filter((l) => l.source === s).reduce((a, l) => a + l.amount, 0) }));
  const total = bySource.reduce((a, b) => a + b.amount, 0);
  const byItem = Object.values(lines.reduce<Record<string, { item: string; amount: number }>>((acc, l) => {
    const k = l.label.replace(/ \(.*\)$/, "");
    (acc[k] ??= { item: k, amount: 0 }).amount += l.amount;
    return acc;
  }, {})).sort((a, b) => b.amount - a.amount);
  const perHeadDay = t.animalDays ? total / t.animalDays : null;
  const perKg = t.kgGained ? total / t.kgGained : null;
  const csv: CsvRow[] = [...bySource.map((b) => ({ group: "source", name: b.source, amount: Math.round(b.amount) })), ...byItem.map((b) => ({ group: "item", name: b.item, amount: Math.round(b.amount) }))];
  return (
    <Section title="Cost analysis" description="All feedlot costs so far (active + sold + died)." actions={<><PrintBtn /><CsvButton rows={csv} filename="asalvest-cost-analysis" /></>}>
      <ReportTitle title="Cost analysis" sub={`${t.animalDays.toLocaleString()} animal-days on feed · ${kg(t.kgGained, 0)} gained`} />
      <div className="mb-4 grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <Stat label="Total cost" value={money(total)} />
        {bySource.map((b) => <Stat key={b.source} label={b.source} value={money(b.amount)} hint={total ? pct(b.amount / total) : undefined} />)}
        <Stat label="Cost per head per day" value={money(perHeadDay)} tone="brand" />
        <Stat label="Cost per kg gained" value={money(perKg)} tone="brand" />
      </div>
      <div className="grid gap-5 lg:grid-cols-2">
        <SimpleBarChart data={bySource.map((b) => ({ name: b.source, amount: Math.round(b.amount) }))} xKey="name" bars={[{ key: "amount", label: "KSh" }]} colorByIndex height={240} />
        <Table>
          <THead><TR><TH>Item</TH><TH className="text-right">KSh</TH><TH className="text-right">Share</TH></TR></THead>
          <TBody>{byItem.map((b) => <TR key={b.item}><TD className="whitespace-normal">{b.item}</TD><TD className="text-right tabular-nums">{money(b.amount)}</TD><TD className="text-right tabular-nums">{total ? pct(b.amount / total) : "–"}</TD></TR>)}</TBody>
        </Table>
      </div>
    </Section>
  );
}

function Herd() {
  const { rows } = useApp();
  const t = totals(rows);
  const tak = { active: rows.filter((r) => r.animal.takaful_status === "Active").length, inactive: rows.filter((r) => r.animal.takaful_status === "Inactive").length };
  const exposed = rows.filter((r) => r.animal.status === "Active" && r.animal.takaful_status === "Inactive");
  const csv: CsvRow[] = rows.map((r) => ({ tag: r.animal.tag, member: r.member?.full_name, breed: r.animal.breed, stay: r.animal.stay_days, status: r.animal.status, takaful: r.animal.takaful_status, day: r.days, entry_kg: r.animal.entry_weight, latest_kg: r.weight.latest, entry_value: r.animal.entry_value }));
  return (
    <Section title="Herd status & Takaful coverage" actions={<><PrintBtn /><CsvButton rows={csv} filename="asalvest-herd-takaful" /></>}>
      <ReportTitle title="Herd status & Takaful coverage" />
      <div className="mb-4 grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <Stat label="Total animals" value={t.animals} />
        <Stat label="Active" value={t.active} tone="brand" />
        <Stat label="Sold" value={t.sold} />
        <Stat label="Died" value={t.died} tone={t.died ? "bad" : undefined} />
        <Stat label="Takaful active" value={tak.active} hint={t.animals ? pct(tak.active / t.animals) : undefined} tone="good" />
        <Stat label="Takaful inactive" value={tak.inactive} hint={exposed.length ? `${exposed.length} active animal(s) uninsured` : undefined} tone={exposed.length ? "bad" : undefined} />
      </div>
      {rows.length === 0 ? <Empty>No animals yet.</Empty> : (
        <Table>
          <THead><TR><TH>Tag</TH><TH>Member</TH><TH>Breed</TH><TH>Status</TH><TH>Takaful</TH><TH>Day</TH><TH>Entry kg</TH><TH>Latest kg</TH><TH className="text-right">Entry value</TH></TR></THead>
          <TBody>
            {rows.map((r) => (
              <TR key={r.animal.id}>
                <TD className="font-medium">{r.animal.tag}</TD><TD>{r.member?.full_name}</TD><TD>{r.animal.breed}</TD>
                <TD><StatusBadge status={r.animal.status} /></TD>
                <TD><Badge tone={r.animal.takaful_status === "Active" ? "green" : "amber"}>{r.animal.takaful_status}</Badge></TD>
                <TD>{r.days}/{r.animal.stay_days}</TD><TD className="tabular-nums">{kg(r.animal.entry_weight)}</TD><TD className="tabular-nums">{kg(r.weight.latest)}</TD>
                <TD className="text-right tabular-nums">{money(r.animal.entry_value)}</TD>
              </TR>
            ))}
          </TBody>
        </Table>
      )}
    </Section>
  );
}

function Cohort() {
  const { ds, rows } = useApp();
  const data = useMemo(() => CATEGORIES.map((c) => {
    const members = ds.members.filter((m) => m.categories.includes(c));
    const ids = new Set(members.map((m) => m.id));
    const mine = rows.filter((r) => ids.has(r.animal.member_id));
    const sold = mine.filter((r) => r.sale);
    const paid = sold.reduce((s, r) => s + r.settlement!.netPayout + r.settlement!.advance, 0);
    const gain = sold.reduce((s, r) => s + r.settlement!.whatIf.gain, 0);
    const entrySold = sold.reduce((s, r) => s + r.animal.entry_value, 0);
    return {
      category: c, members: members.length, animals: mine.length, active: mine.filter((r) => r.animal.status === "Active").length, sold: sold.length,
      entry_value: mine.reduce((s, r) => s + r.animal.entry_value, 0), paid_out: Math.round(paid), member_gain: Math.round(gain),
      uplift: entrySold ? gain / entrySold : null,
      est_active: Math.round(mine.filter((r) => r.animal.status === "Active").reduce((s, r) => s + (r.settlement?.whatIf.gain ?? 0), 0)),
    };
  }), [ds.members, rows]);
  const csv: CsvRow[] = data.map((d) => ({ ...d, uplift: d.uplift == null ? "" : (d.uplift * 100).toFixed(1) + "%" }));
  return (
    <Section title="Cohort & gender / youth impact" description="A member can be in more than one group (e.g. Youth and Women), so they count in each." actions={<><PrintBtn /><CsvButton rows={csv} filename="asalvest-cohort-impact" /></>}>
      <ReportTitle title="Cohort & gender / youth impact" sub={`${ds.members.length} members`} />
      <Table>
        <THead><TR><TH>Group</TH><TH>Members</TH><TH>Animals</TH><TH>Active</TH><TH>Sold</TH><TH className="text-right">Entry value</TH><TH className="text-right">Paid to members</TH><TH className="text-right">Gain vs selling at entry</TH><TH className="text-right">Uplift</TH><TH className="text-right">Projected gain (active)</TH></TR></THead>
        <TBody>
          {data.map((d) => (
            <TR key={d.category}>
              <TD className="font-medium">{d.category}</TD><TD>{d.members}</TD><TD>{d.animals}</TD><TD>{d.active}</TD><TD>{d.sold}</TD>
              <TD className="text-right tabular-nums">{money(d.entry_value)}</TD><TD className="text-right tabular-nums">{money(d.paid_out)}</TD>
              <TD className="text-right tabular-nums text-emerald-700">{money(d.member_gain)}</TD><TD className="text-right tabular-nums">{pct(d.uplift)}</TD>
              <TD className="text-right tabular-nums">{money(d.est_active)}</TD>
            </TR>
          ))}
        </TBody>
      </Table>
      <div className="mt-5">
        <SimpleBarChart data={data.map((d) => ({ name: d.category, realised: d.member_gain, projected: d.est_active }))} xKey="name" bars={[{ key: "realised", label: "Gain realised (KSh)" }, { key: "projected", label: "Projected gain, active (KSh)" }]} height={240} />
      </div>
    </Section>
  );
}
