import Link from "next/link";
import { PageHeader } from "@/components/shell/portal-shell";
import { CycleSelect } from "@/components/cycle-select";
import { StatCard, SectionTitle } from "@/components/stat-card";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { SimpleBarChart, SimpleLineChart } from "@/components/charts";
import { createClient } from "@/lib/supabase/server";
import { loadHerd, pickCycle, loadCycles } from "@/lib/data/herd";
import { WEIGH_DAYS, MORTALITY_ALERT_RATE } from "@/lib/calc";
import { fmtKsh, fmtNum, fmtPct } from "@/lib/utils";

export default async function AdminDashboard({ searchParams }: { searchParams: Promise<{ cycle?: string }> }) {
  const supabase = await createClient();
  const sp = await searchParams;
  const cycles = await loadCycles(supabase);
  if (!cycles.length) {
    return (
      <Card>
        <CardContent className="pt-5">
          No cycles yet. Start by creating one on the <Link className="text-brand underline" href="/admin/assumptions">Cycle Assumptions</Link> tab.
        </CardContent>
      </Card>
    );
  }
  const cycleId = pickCycle(cycles, sp.cycle);
  const { rows, kpis, costs } = await loadHerd(supabase, cycleId);
  const cycleName = cycleId === "all" ? "All cycles" : cycles.find((c) => c.id === cycleId)?.name;

  // Average herd weight at each weighing day vs. the target line
  const eligible = rows.filter((r) => r.status !== "Died");
  const avgEntry = eligible.length ? eligible.reduce((s, r) => s + Number(r.entry_weight), 0) / eligible.length : 0;
  const weightCurve = [
    { day: "Entry", actual: Math.round(avgEntry), target: Math.round(avgEntry) },
    ...WEIGH_DAYS.map((d) => {
      const ws = eligible.map((r) => r.weights[d]).filter((w): w is number => w != null);
      return {
        day: `Day ${d}`,
        actual: ws.length ? Math.round(ws.reduce((s, w) => s + w, 0) / ws.length) : null,
        target: Math.round(avgEntry + (kpis.targetAdg ?? 0) * d),
      };
    }),
  ];

  const byCategory = Object.entries(
    costs.reduce<Record<string, number>>((acc, c) => ((acc[c.category] = (acc[c.category] ?? 0) + Number(c.amount)), acc), {}),
  )
    .map(([category, amount]) => ({ category, amount }))
    .sort((a, b) => b.amount - a.amount);

  const anySold = kpis.sold > 0;

  return (
    <>
      <PageHeader
        title={`Cycle Dashboard – ${cycleName}`}
        description="Live summary of the herd, performance and money for the selected cycle."
        actions={<CycleSelect cycles={cycles} value={cycleId} />}
      />

      <SectionTitle>Herd</SectionTitle>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
        <StatCard label="Animals registered" value={kpis.registered} />
        <StatCard label="Active on feed" value={kpis.active} />
        <StatCard label="Sold" value={kpis.sold} />
        <StatCard label="Died" value={kpis.died} />
        <StatCard
          label="Mortality rate"
          value={fmtPct(kpis.mortalityRate)}
          tone={kpis.mortalityAlert ? "alert" : "good"}
          sub={kpis.mortalityAlert ? `ALERT: above ${fmtPct(MORTALITY_ALERT_RATE)} – needs action` : `Target: ${fmtPct(MORTALITY_ALERT_RATE)} or less`}
        />
      </div>

      <SectionTitle>Performance</SectionTitle>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <StatCard
          label="Herd avg daily gain"
          value={kpis.herdAdg != null ? `${fmtNum(kpis.herdAdg, 2)} kg/day` : "–"}
          tone={kpis.herdAdg != null && kpis.targetAdg != null && kpis.herdAdg < kpis.targetAdg ? "alert" : "default"}
          sub={`Target: ${fmtNum(kpis.targetAdg, 2)} kg/day`}
        />
        <StatCard label="Total kg gained" value={`${fmtNum(kpis.kgGained)} kg`} sub="Active + sold animals" />
        <StatCard label="Avg cost of gain" value={kpis.costOfGain != null ? `${fmtKsh(kpis.costOfGain)}/kg` : "–"} sub="Total costs ÷ kg gained" />
        <StatCard label="Cost per head" value={fmtKsh(kpis.costPerHead)} sub="Total costs ÷ active + sold animals" />
      </div>

      <SectionTitle>Money</SectionTitle>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-5">
        <StatCard label="Entry value of herd" value={fmtKsh(kpis.totalEntryValue)} />
        <StatCard label="Operating costs to date" value={fmtKsh(kpis.totalCosts)} />
        <StatCard label="Projected value (active)" value={fmtKsh(kpis.projectedHerdValue)} sub="Latest weights × expected price" />
        <StatCard label="Actual sales received" value={fmtKsh(kpis.actualSales)} />
        <StatCard
          label={anySold && kpis.active === 0 ? "Realized net profit" : "Projected net profit"}
          value={fmtKsh(kpis.netProfit)}
          tone={kpis.netProfit < 0 ? "alert" : "good"}
          sub="Sales + projected + Takaful claims − entry value − costs"
        />
      </div>
      <div className="mt-3 grid grid-cols-2 gap-3 md:grid-cols-3">
        <StatCard label="Profit on sold animals" value={fmtKsh(kpis.realizedProfit)} />
        <StatCard label="Paid out to members" value={fmtKsh(kpis.paidToMembers)} sub="Payouts marked Paid" />
        <StatCard label="Takaful claims received" value={fmtKsh(kpis.claimsReceived)} />
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Average herd weight vs target</CardTitle>
          </CardHeader>
          <CardContent>
            <SimpleLineChart
              data={weightCurve}
              xKey="day"
              lines={[
                { key: "actual", label: "Actual avg weight (kg)" },
                { key: "target", label: "Target path (kg)", color: "#c98a2b", dashed: true },
              ]}
            />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Costs by category</CardTitle>
          </CardHeader>
          <CardContent>
            {byCategory.length ? (
              <SimpleBarChart data={byCategory} xKey="category" bars={[{ key: "amount", label: "KSh" }]} horizontal colorByIndex />
            ) : (
              <p className="text-sm text-slate-500">No costs recorded yet.</p>
            )}
          </CardContent>
        </Card>
      </div>
    </>
  );
}
