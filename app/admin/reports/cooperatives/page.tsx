import { ReportHeader } from "../report-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { SimpleBarChart } from "@/components/charts";
import { createClient } from "@/lib/supabase/server";
import { loadHerd, loadCycles, pickCycle } from "@/lib/data/herd";
import { herdKpis, MORTALITY_ALERT_RATE } from "@/lib/calc";
import { fmtKsh, fmtNum, fmtPct, cn } from "@/lib/utils";

export default async function CoopReport({ searchParams }: { searchParams: Promise<{ cycle?: string }> }) {
  const supabase = await createClient();
  const sp = await searchParams;
  const cycles = await loadCycles(supabase);
  const cycleId = pickCycle(cycles, sp.cycle);
  const { rows } = await loadHerd(supabase, cycleId);

  const names = [...new Set(rows.map((r) => r.cooperative?.name ?? "Unknown"))].sort();
  const data = names.map((name) => {
    const rs = rows.filter((r) => (r.cooperative?.name ?? "Unknown") === name);
    const k = herdKpis(rs, []);
    const paid = rs.filter((r) => r.payout?.is_paid && r.waterfall).reduce((s, r) => s + r.waterfall!.totalPayout, 0);
    const profitShare = rs.filter((r) => r.payout?.is_paid && r.waterfall).reduce((s, r) => s + r.waterfall!.memberShare, 0);
    const owed = rs.filter((r) => !r.payout?.is_paid && r.waterfall).reduce((s, r) => s + r.waterfall!.totalPayout, 0);
    return { name, ...k, paid, profitShare, owed, members: new Set(rs.map((r) => r.member_id)).size };
  });

  return (
    <>
      <ReportHeader
        title="Cooperative & Herd Performance"
        subtitle={cycleId === "all" ? "All cycles" : cycles.find((c) => c.id === cycleId)?.name ?? ""}
        cycles={cycles}
        cycleId={cycleId}
        csvName="cooperative-performance"
        csv={data.map((d) => ({
          Cooperative: d.name, Members: d.members, "Head count": d.registered, Active: d.active, Sold: d.sold, Died: d.died,
          "Mortality %": d.mortalityRate != null ? (d.mortalityRate * 100).toFixed(1) : "", "Avg ADG (kg/day)": d.herdAdg?.toFixed(2) ?? "",
          "Entry value (KSh)": d.totalEntryValue, "Paid to members (KSh)": d.paid, "Of which profit share (KSh)": d.profitShare, "Still owed (KSh)": d.owed,
        }))}
      />
      <Table>
        <THead>
          <TR>
            <TH>Cooperative</TH><TH className="text-right">Members</TH><TH className="text-right">Head</TH><TH className="text-right">Active</TH><TH className="text-right">Sold</TH>
            <TH className="text-right">Died</TH><TH className="text-right">Mortality</TH><TH className="text-right">Avg ADG</TH><TH className="text-right">Entry value</TH>
            <TH className="text-right">Paid to members</TH><TH className="text-right">Still owed</TH>
          </TR>
        </THead>
        <TBody>
          {data.map((d) => (
            <TR key={d.name}>
              <TD className="font-semibold">{d.name}</TD>
              <TD className="text-right">{d.members}</TD><TD className="text-right">{d.registered}</TD><TD className="text-right">{d.active}</TD>
              <TD className="text-right">{d.sold}</TD><TD className="text-right">{d.died}</TD>
              <TD className={cn("text-right", d.mortalityRate != null && d.mortalityRate > MORTALITY_ALERT_RATE && "font-semibold text-red-700")}>{fmtPct(d.mortalityRate)}</TD>
              <TD className="text-right">{d.herdAdg != null ? `${fmtNum(d.herdAdg, 2)}` : "–"}</TD>
              <TD className="text-right">{fmtKsh(d.totalEntryValue)}</TD>
              <TD className="text-right">{fmtKsh(d.paid)}</TD>
              <TD className="text-right">{fmtKsh(d.owed)}</TD>
            </TR>
          ))}
        </TBody>
      </Table>
      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <Card className="avoid-break">
          <CardHeader><CardTitle>Average daily gain (kg/day)</CardTitle></CardHeader>
          <CardContent><SimpleBarChart data={data.map((d) => ({ coop: d.name, adg: d.herdAdg != null ? Math.round(d.herdAdg * 100) / 100 : 0 }))} xKey="coop" bars={[{ key: "adg", label: "ADG" }]} /></CardContent>
        </Card>
        <Card className="avoid-break">
          <CardHeader><CardTitle>Payouts to members (KSh)</CardTitle></CardHeader>
          <CardContent><SimpleBarChart data={data.map((d) => ({ coop: d.name, paid: Math.round(d.paid), owed: Math.round(d.owed) }))} xKey="coop" bars={[{ key: "paid", label: "Paid" }, { key: "owed", label: "Still owed", color: "#c98a2b" }]} /></CardContent>
        </Card>
      </div>
    </>
  );
}
