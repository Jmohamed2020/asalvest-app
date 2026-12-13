import { ReportHeader } from "../report-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/form";
import { buttonVariants } from "@/components/ui/button";
import { SimpleBarChart } from "@/components/charts";
import { createClient } from "@/lib/supabase/server";
import { loadHerd, loadCycles, pickCycle } from "@/lib/data/herd";
import { COST_CATEGORIES } from "@/lib/constants";
import { fmtKsh, fmtPct, cn } from "@/lib/utils";

const inRange = (d: string | null | undefined, from?: string, to?: string) => !!d && (!from || d >= from) && (!to || d <= to);

export default async function PnlReport({ searchParams }: { searchParams: Promise<{ cycle?: string; from?: string; to?: string }> }) {
  const supabase = await createClient();
  const sp = await searchParams;
  const cycles = await loadCycles(supabase);
  const cycleId = pickCycle(cycles, sp.cycle ?? "all");
  const { rows, costs } = await loadHerd(supabase, cycleId);

  // Revenue is recognised on the sale date; expenses on the cost date.
  const sales = rows.filter((r) => r.waterfall && inRange(r.payout?.sale_date, sp.from, sp.to));
  const share = sales.reduce((s, r) => s + r.waterfall!.asalvestShare, 0);
  const recovery = sales.reduce((s, r) => s + r.waterfall!.costRecovery, 0);
  const revenue = share + recovery;
  const exp = costs.filter((c) => inRange(c.cost_date, sp.from, sp.to));
  const byCat = COST_CATEGORIES.map((cat) => ({ category: cat, amount: exp.filter((c) => c.category === cat).reduce((s, c) => s + Number(c.amount), 0) })).filter((x) => x.amount > 0);
  const totalExp = byCat.reduce((s, c) => s + c.amount, 0);
  const net = revenue - totalExp;
  const claims = rows.reduce((s, r) => s + r.claimPayout, 0);

  const months = [...new Set([...sales.map((r) => r.payout!.sale_date!.slice(0, 7)), ...exp.map((c) => c.cost_date.slice(0, 7))])].sort();
  const monthly = months.map((m) => {
    const rev = sales.filter((r) => r.payout!.sale_date!.startsWith(m)).reduce((s, r) => s + r.waterfall!.asalvestShare + r.waterfall!.costRecovery, 0);
    const ex = exp.filter((c) => c.cost_date.startsWith(m)).reduce((s, c) => s + Number(c.amount), 0);
    return { month: m, Revenue: Math.round(rev), Expenses: Math.round(ex), "Net income": Math.round(rev - ex) };
  });

  const Line = ({ k, v, bold, indent, neg }: { k: string; v: number; bold?: boolean; indent?: boolean; neg?: boolean }) => (
    <div className={cn("flex justify-between py-1.5", bold && "border-t border-slate-300 font-bold", indent && "pl-5 text-slate-600")}>
      <span>{k}</span><span className={cn("tabular-nums", (neg || v < 0) && "text-red-700")}>{neg ? `(${fmtKsh(v)})` : fmtKsh(v)}</span>
    </div>
  );

  const periodLabel = sp.from || sp.to ? `${sp.from ?? "start"} to ${sp.to ?? "today"}` : "All dates";
  return (
    <>
      <ReportHeader
        title="ASALvest Profit & Loss Statement"
        subtitle={`${cycleId === "all" ? "All cycles" : cycles.find((c) => c.id === cycleId)?.name} · ${periodLabel}`}
        cycles={cycles}
        cycleId={cycleId}
        csvName="asalvest-pnl"
        csv={[
          { Line: "ASALvest profit share", "Amount (KSh)": share },
          { Line: "Service / input fee recovery", "Amount (KSh)": recovery },
          { Line: "Total revenue", "Amount (KSh)": revenue },
          ...byCat.map((c) => ({ Line: `Expense: ${c.category}`, "Amount (KSh)": -c.amount })),
          { Line: "Total operating expenses", "Amount (KSh)": -totalExp },
          { Line: "Net operating income", "Amount (KSh)": net },
          { Line: "Net margin %", "Amount (KSh)": revenue ? (net / revenue * 100).toFixed(1) : "" },
        ]}
        extraFilters={
          <form className="flex flex-wrap items-end gap-2 text-sm">
            <input type="hidden" name="cycle" value={cycleId} />
            <label className="flex flex-col gap-1">From<Input type="date" name="from" defaultValue={sp.from} /></label>
            <label className="flex flex-col gap-1">To<Input type="date" name="to" defaultValue={sp.to} /></label>
            <button className={buttonVariants({ variant: "outline" })}>Apply dates</button>
          </form>
        }
      />
      <div className="grid gap-5 lg:grid-cols-2">
        <Card className="avoid-break">
          <CardHeader><CardTitle>Statement</CardTitle></CardHeader>
          <CardContent className="text-sm">
            <div className="font-semibold text-brand">Revenue</div>
            <Line k="ASALvest profit share" v={share} indent />
            <Line k="Service / input fee recovery" v={recovery} indent />
            <Line k="Total revenue" v={revenue} bold />
            <div className="mt-3 font-semibold text-brand">Direct operating expenses</div>
            {byCat.map((c) => <Line key={c.category} k={c.category} v={c.amount} indent neg />)}
            <Line k="Total operating expenses" v={totalExp} bold neg />
            <div className="mt-3 rounded-lg bg-sand px-3 py-1">
              <Line k="Net operating income" v={net} bold />
              <div className="flex justify-between pb-1.5 text-sm"><span>Net margin</span><span>{revenue ? fmtPct(net / revenue) : "–"}</span></div>
            </div>
            <p className="mt-3 text-xs text-slate-500">
              Revenue counts animals sold in the period ({sales.length}). Fee recovery is the part of each sale that repays the costs ASALvest spent on that animal
              (sale price − entry value − both profit shares). Costs for animals still on feed are expenses now and are recovered when they sell.
              Takaful claims received ({fmtKsh(claims)}) are shown on the dashboard and not counted here as ASALvest income.
            </p>
          </CardContent>
        </Card>
        <Card className="avoid-break">
          <CardHeader><CardTitle>By month</CardTitle></CardHeader>
          <CardContent>
            {monthly.length ? (
              <SimpleBarChart data={monthly} xKey="month" bars={[{ key: "Revenue", label: "Revenue" }, { key: "Expenses", label: "Expenses", color: "#b5523b" }, { key: "Net income", label: "Net income", color: "#c98a2b" }]} />
            ) : <p className="text-sm text-slate-500">No activity in this period.</p>}
          </CardContent>
        </Card>
      </div>
    </>
  );
}
