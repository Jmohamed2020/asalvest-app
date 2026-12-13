import { ReportHeader } from "../report-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { StatCard } from "@/components/stat-card";
import { SimpleBarChart } from "@/components/charts";
import { createClient } from "@/lib/supabase/server";
import { loadHerd, loadCycles, pickCycle } from "@/lib/data/herd";
import { COST_CATEGORIES, FEED_VET_CATEGORIES } from "@/lib/constants";
import { unitEconomics } from "@/lib/calc";
import { fmtKsh, fmtNum, fmtPct } from "@/lib/utils";

export default async function CostAnalysis({ searchParams }: { searchParams: Promise<{ cycle?: string }> }) {
  const supabase = await createClient();
  const sp = await searchParams;
  const cycles = await loadCycles(supabase);
  const cycleId = pickCycle(cycles, sp.cycle);
  const { rows, costs, basis } = await loadHerd(supabase, cycleId);

  const total = costs.reduce((s, c) => s + Number(c.amount), 0);
  const cats = COST_CATEGORIES.map((cat) => {
    const amount = costs.filter((c) => c.category === cat).reduce((s, c) => s + Number(c.amount), 0);
    return { category: cat, amount, pct: total ? amount / total : 0 };
  }).filter((c) => c.amount > 0).sort((a, b) => b.amount - a.amount);

  const bases = cycleId === "all" ? Object.values(basis) : [basis[cycleId]].filter(Boolean);
  const animalDays = bases.reduce((s, b) => s + b.eligibleAnimalDays, 0);
  const heads = bases.reduce((s, b) => s + b.eligibleHeads, 0);
  const feedVet = costs.filter((c) => FEED_VET_CATEGORIES.includes(c.category)).reduce((s, c) => s + Number(c.amount), 0);
  const kgGained = rows.filter((r) => r.status !== "Died").reduce((s, r) => s + Math.max(0, r.perf.totalGain), 0);
  const costPerKg = kgGained ? feedVet / kgGained : null;
  const benchCycles = cycleId === "all" ? cycles : cycles.filter((c) => c.id === cycleId);
  const benches = benchCycles.map((c) => unitEconomics(c).benchmarkCostOfGain).filter((x): x is number => x != null);
  const benchmark = benches.length ? benches.reduce((s, x) => s + x, 0) / benches.length : null;
  const budgetPerDay = benchCycles.length ? benchCycles.reduce((s, c) => s + (Number(c.budget_feed_vet_per_head) + Number(c.budget_fixed_fees_per_head)) / c.length_days, 0) / benchCycles.length : null;

  return (
    <>
      <ReportHeader
        title="Operating Cost & Cost-of-Gain Analysis"
        subtitle={cycleId === "all" ? "All cycles" : cycles.find((c) => c.id === cycleId)?.name ?? ""}
        cycles={cycles}
        cycleId={cycleId}
        csvName="cost-analysis"
        csv={cats.map((c) => ({ Category: c.category, "Amount (KSh)": c.amount, "% of total": (c.pct * 100).toFixed(1) }))}
      />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <StatCard label="Total operating spend" value={fmtKsh(total)} sub={`${heads} animals sharing costs`} />
        <StatCard label="Cost per head per day" value={fmtKsh(animalDays ? total / animalDays : null)} sub={`Budget: ${fmtKsh(budgetPerDay)} · ${fmtNum(animalDays)} animal-days`}
          tone={budgetPerDay != null && animalDays > 0 && total / animalDays > budgetPerDay ? "alert" : "good"} />
        <StatCard label="Feed & vet cost per kg gained" value={costPerKg != null ? `${fmtKsh(costPerKg)}/kg` : "–"}
          sub={`Benchmark: ${benchmark != null ? fmtKsh(benchmark) + "/kg" : "–"}`} tone={costPerKg != null && benchmark != null && costPerKg > benchmark ? "alert" : "good"} />
        <StatCard label="Herd kg gained" value={`${fmtNum(kgGained)} kg`} sub={`Feed & vet spend ${fmtKsh(feedVet)}`} />
      </div>
      <p className="mt-2 text-xs text-slate-500">
        Benchmark cost of gain = budgeted feed & vet cost per head ÷ (target ADG × cycle length), from Cycle Assumptions.
        Red means above benchmark.
      </p>
      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <Card className="avoid-break">
          <CardHeader><CardTitle>Spend by category</CardTitle></CardHeader>
          <CardContent>
            <Table>
              <THead><TR><TH>Category</TH><TH className="text-right">KSh</TH><TH className="text-right">% of total</TH></TR></THead>
              <TBody>
                {cats.map((c) => (
                  <TR key={c.category}><TD>{c.category}</TD><TD className="text-right">{fmtKsh(c.amount)}</TD><TD className="text-right">{fmtPct(c.pct)}</TD></TR>
                ))}
                <TR className="font-semibold"><TD>Total</TD><TD className="text-right">{fmtKsh(total)}</TD><TD className="text-right">100%</TD></TR>
              </TBody>
            </Table>
          </CardContent>
        </Card>
        <Card className="avoid-break">
          <CardHeader><CardTitle>Share of spend</CardTitle></CardHeader>
          <CardContent>
            <SimpleBarChart data={cats.map((c) => ({ category: c.category, pct: Math.round(c.pct * 1000) / 10 }))} xKey="category" bars={[{ key: "pct", label: "% of spend" }]} horizontal colorByIndex />
          </CardContent>
        </Card>
      </div>
    </>
  );
}
