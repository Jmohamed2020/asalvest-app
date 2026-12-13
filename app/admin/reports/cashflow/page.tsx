import { ReportHeader } from "../report-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { StatCard } from "@/components/stat-card";
import { SimpleBarChart } from "@/components/charts";
import { createClient } from "@/lib/supabase/server";
import { loadHerd, loadCycles, pickCycle } from "@/lib/data/herd";
import { addDays, daysBetween } from "@/lib/calc";
import { fmtDate, fmtKsh, cn } from "@/lib/utils";

export default async function CashflowReport({ searchParams }: { searchParams: Promise<{ cycle?: string }> }) {
  const supabase = await createClient();
  const sp = await searchParams;
  const cycles = await loadCycles(supabase);
  const cycleId = pickCycle(cycles, sp.cycle ?? "all");
  const { rows, today } = await loadHerd(supabase, cycleId);

  const active = rows.filter((r) => r.status === "Active");
  const capitalTied = active.reduce((s, r) => s + Number(r.entry_value) + r.allocatedCosts, 0);
  const advances = rows.reduce((s, r) => s + r.advance, 0);
  const unpaid = rows
    .filter((r) => r.waterfall && !r.payout?.is_paid)
    .map((r) => ({ r, days: r.payout?.sale_date ? daysBetween(r.payout.sale_date, today) : 0 }))
    .sort((a, b) => b.days - a.days);
  const owed = unpaid.reduce((s, u) => s + u.r.waterfall!.totalPayout, 0);
  const buckets = [
    { label: "0–7 days", min: 0, max: 7 },
    { label: "8–30 days", min: 8, max: 30 },
    { label: "Over 30 days", min: 31, max: Infinity },
  ].map((b) => {
    const us = unpaid.filter((u) => u.days >= b.min && u.days <= b.max);
    return { ...b, count: us.length, amount: us.reduce((s, u) => s + u.r.waterfall!.totalPayout, 0) };
  });

  const inflows = active
    .map((r) => {
      const exit = addDays(r.entry_date, r.cycle.length_days);
      // Expected price at exit: projected finished weight (latest + target ADG for remaining days) x expected price
      const remaining = Math.max(0, r.cycle.length_days - (r.perf.daysElapsed ?? 0));
      const finishKg = r.perf.latestWeight + Number(r.cycle.target_adg) * remaining;
      const expected = r.perf.latestWeight > 0 ? (r.perf.projectedSale / r.perf.latestWeight) * finishKg : 0;
      return { r, exit, expected, overdue: exit < today };
    })
    .sort((a, b) => a.exit.localeCompare(b.exit));
  const byMonth = Object.entries(
    inflows.reduce<Record<string, number>>((acc, i) => ((acc[i.exit.slice(0, 7)] = (acc[i.exit.slice(0, 7)] ?? 0) + i.expected), acc), {}),
  ).map(([month, amount]) => ({ month, amount: Math.round(amount) }));
  const expectedTotal = inflows.reduce((s, i) => s + i.expected, 0);

  return (
    <>
      <ReportHeader
        title="Cash Flow & Liabilities / Payouts Aging"
        subtitle={cycleId === "all" ? "All cycles" : cycles.find((c) => c.id === cycleId)?.name ?? ""}
        cycles={cycles}
        cycleId={cycleId}
        csvName="cashflow-liabilities"
        csv={[
          ...unpaid.map((u) => ({ Section: "Unpaid member balance", Tag: u.r.tag_id, Member: u.r.member?.full_name, Phone: u.r.member?.phone, Date: u.r.payout?.sale_date, "Days outstanding": u.days, "Amount (KSh)": u.r.waterfall!.totalPayout })),
          ...inflows.map((i) => ({ Section: "Expected sale inflow", Tag: i.r.tag_id, Member: i.r.member?.full_name, Phone: i.r.member?.phone, Date: i.exit, "Days outstanding": "", "Amount (KSh)": Math.round(i.expected) })),
        ]}
      />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <StatCard label="Capital tied up in active animals" value={fmtKsh(capitalTied)} sub={`${active.length} animals: entry value + costs so far`} />
        <StatCard label="Unpaid member balances" value={fmtKsh(owed)} sub={`${unpaid.length} sold, not yet paid`} tone={owed > 0 ? "alert" : "default"} />
        <StatCard label="Entry advances disbursed" value={fmtKsh(advances)} />
        <StatCard label="Expected sale inflows" value={fmtKsh(expectedTotal)} sub="Active animals at target exit date" />
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <Card className="avoid-break">
          <CardHeader><CardTitle>Payouts aging (money owed to members)</CardTitle></CardHeader>
          <CardContent>
            <div className="mb-3 grid grid-cols-3 gap-2 text-center text-sm">
              {buckets.map((b) => (
                <div key={b.label} className={cn("rounded-lg p-2", b.min > 30 && b.count ? "bg-red-50 text-red-800" : "bg-slate-50")}>
                  <div className="text-xs">{b.label}</div><div className="font-bold">{fmtKsh(b.amount)}</div><div className="text-xs">{b.count} member(s)</div>
                </div>
              ))}
            </div>
            <Table>
              <THead><TR><TH>Tag</TH><TH>Member</TH><TH>Sold</TH><TH className="text-right">Days</TH><TH className="text-right">Owed</TH></TR></THead>
              <TBody>
                {unpaid.map((u) => (
                  <TR key={u.r.id}><TD>{u.r.tag_id}</TD><TD>{u.r.member?.full_name}<div className="text-xs text-slate-500">{u.r.member?.phone}</div></TD><TD>{fmtDate(u.r.payout?.sale_date)}</TD><TD className="text-right">{u.days}</TD><TD className="text-right font-semibold">{fmtKsh(u.r.waterfall!.totalPayout)}</TD></TR>
                ))}
                {!unpaid.length && <TR><TD colSpan={5} className="py-4 text-center text-slate-500">All sold animals have been paid.</TD></TR>}
              </TBody>
            </Table>
          </CardContent>
        </Card>
        <Card className="avoid-break">
          <CardHeader><CardTitle>Expected sale inflows by month</CardTitle></CardHeader>
          <CardContent>
            {byMonth.length ? <SimpleBarChart data={byMonth} xKey="month" bars={[{ key: "amount", label: "KSh" }]} /> : <p className="text-sm text-slate-500">No active animals.</p>}
            <Table>
              <THead><TR><TH>Tag</TH><TH>Member</TH><TH>Target exit</TH><TH className="text-right">Expected sale</TH></TR></THead>
              <TBody>
                {inflows.map((i) => (
                  <TR key={i.r.id}><TD>{i.r.tag_id}</TD><TD>{i.r.member?.full_name}</TD><TD className={cn(i.overdue && "text-red-700")}>{fmtDate(i.exit)}{i.overdue && " (overdue)"}</TD><TD className="text-right">{fmtKsh(i.expected)}</TD></TR>
                ))}
              </TBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </>
  );
}
