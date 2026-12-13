import { ReportHeader } from "../report-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { StatCard } from "@/components/stat-card";
import { SimpleBarChart } from "@/components/charts";
import { createClient } from "@/lib/supabase/server";
import { loadHerd, loadCycles, pickCycle } from "@/lib/data/herd";
import type { HerdRow } from "@/lib/calc";
import { fmtKsh, fmtPct } from "@/lib/utils";

function summarise(label: string, rs: HerdRow[], allMembers: number, allAnimals: number) {
  const members = new Set(rs.map((r) => r.member_id)).size;
  const paidRows = rs.filter((r) => r.payout?.is_paid && r.waterfall);
  return {
    group: label,
    members,
    memberPct: allMembers ? members / allMembers : 0,
    animals: rs.length,
    animalPct: allAnimals ? rs.length / allAnimals : 0,
    entryValue: rs.reduce((s, r) => s + Number(r.entry_value), 0),
    profitPaid: paidRows.reduce((s, r) => s + r.waterfall!.memberShare, 0),
    totalPaid: paidRows.reduce((s, r) => s + r.waterfall!.totalPayout, 0),
  };
}

export default async function InclusionReport({ searchParams }: { searchParams: Promise<{ cycle?: string }> }) {
  const supabase = await createClient();
  const sp = await searchParams;
  const cycles = await loadCycles(supabase);
  const cycleId = pickCycle(cycles, sp.cycle ?? "all");
  const { rows } = await loadHerd(supabase, cycleId);
  const allMembers = new Set(rows.map((r) => r.member_id)).size;
  const n = rows.length;
  const groups = [
    summarise("Women", rows.filter((r) => r.member?.gender === "Female"), allMembers, n),
    summarise("Men", rows.filter((r) => r.member?.gender === "Male"), allMembers, n),
    summarise("Youth (under 35)", rows.filter((r) => r.member?.is_youth), allMembers, n),
    summarise("Young women", rows.filter((r) => r.member?.is_youth && r.member?.gender === "Female"), allMembers, n),
    summarise("All members", rows, allMembers, n),
  ];
  const [women, , youth] = groups;

  return (
    <>
      <ReportHeader
        title="Gender & Youth Inclusion Impact"
        subtitle={`${cycleId === "all" ? "All cycles" : cycles.find((c) => c.id === cycleId)?.name} · for donor and grant reporting`}
        cycles={cycles}
        cycleId={cycleId}
        csvName="inclusion-report"
        csv={groups.map((g) => ({
          Group: g.group, Members: g.members, "% of members": (g.memberPct * 100).toFixed(1), Animals: g.animals, "% of animals": (g.animalPct * 100).toFixed(1),
          "Entry value (KSh)": g.entryValue, "Net profit paid (KSh)": g.profitPaid, "Total paid incl. entry value (KSh)": g.totalPaid,
        }))}
      />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <StatCard label="Women members" value={fmtPct(women.memberPct)} sub={`${women.members} of ${allMembers}`} />
        <StatCard label="Youth members" value={fmtPct(youth.memberPct)} sub={`${youth.members} of ${allMembers}`} />
        <StatCard label="Profit paid to women" value={fmtKsh(women.profitPaid)} sub={`Total paid ${fmtKsh(women.totalPaid)}`} />
        <StatCard label="Profit paid to youth" value={fmtKsh(youth.profitPaid)} sub={`Total paid ${fmtKsh(youth.totalPaid)}`} />
      </div>
      <Card className="avoid-break mt-5">
        <CardHeader><CardTitle>Disaggregated results</CardTitle></CardHeader>
        <CardContent>
          <Table>
            <THead><TR><TH>Group</TH><TH className="text-right">Members</TH><TH className="text-right">% members</TH><TH className="text-right">Animals</TH><TH className="text-right">% animals</TH><TH className="text-right">Entry value</TH><TH className="text-right">Net profit paid</TH><TH className="text-right">Total paid</TH></TR></THead>
            <TBody>
              {groups.map((g) => (
                <TR key={g.group} className={g.group === "All members" ? "bg-slate-50 font-semibold" : ""}>
                  <TD>{g.group}</TD><TD className="text-right">{g.members}</TD><TD className="text-right">{fmtPct(g.memberPct)}</TD>
                  <TD className="text-right">{g.animals}</TD><TD className="text-right">{fmtPct(g.animalPct)}</TD><TD className="text-right">{fmtKsh(g.entryValue)}</TD>
                  <TD className="text-right">{fmtKsh(g.profitPaid)}</TD><TD className="text-right">{fmtKsh(g.totalPaid)}</TD>
                </TR>
              ))}
            </TBody>
          </Table>
          <p className="mt-2 text-xs text-slate-500">“Net profit paid” is the members’ profit share on payouts marked Paid. “Total paid” also includes the entry value returned. Youth = under 35, as recorded at registration.</p>
        </CardContent>
      </Card>
      <Card className="avoid-break mt-5">
        <CardHeader><CardTitle>Money paid by group (KSh)</CardTitle></CardHeader>
        <CardContent>
          <SimpleBarChart data={groups.slice(0, 4).map((g) => ({ group: g.group, profit: Math.round(g.profitPaid), total: Math.round(g.totalPaid) }))} xKey="group"
            bars={[{ key: "profit", label: "Net profit paid" }, { key: "total", label: "Total paid", color: "#c98a2b" }]} />
        </CardContent>
      </Card>
    </>
  );
}
