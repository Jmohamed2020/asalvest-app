import { PageHeader } from "@/components/shell/portal-shell";
import { CycleSelect } from "@/components/cycle-select";
import { ExportCsvButton } from "@/components/export-buttons";
import { StatCard } from "@/components/stat-card";
import { createClient } from "@/lib/supabase/server";
import { loadHerd, loadCycles, pickCycle } from "@/lib/data/herd";
import { fmtKsh } from "@/lib/utils";
import { PayoutTable } from "./payout-table";

export default async function PayoutsPage({ searchParams }: { searchParams: Promise<{ cycle?: string }> }) {
  const supabase = await createClient();
  const sp = await searchParams;
  const cycles = await loadCycles(supabase);
  const cycleId = pickCycle(cycles, sp.cycle);
  const { rows, today } = await loadHerd(supabase, cycleId);
  const list = rows.filter((r) => r.status !== "Died");
  const sold = list.filter((r) => r.waterfall);
  const unpaid = sold.filter((r) => !r.payout?.is_paid);

  return (
    <>
      <PageHeader
        title="Member Payouts & Settlement"
        description="Type the sale details for each animal. Profit, the 70/30 split and the member's payout calculate as you type. Tick Paid once the M-Pesa transfer is done."
        actions={
          <>
            <CycleSelect cycles={cycles} value={cycleId} />
            <ExportCsvButton
              filename="member-payouts"
              rows={list.map((r) => ({
                "Tag ID": r.tag_id, "Owner name": r.member?.full_name, Phone: r.member?.phone, Cooperative: r.cooperative?.name, Cycle: r.cycle.name,
                "Entry value (KSh)": r.entry_value, "Paid at entry?": r.paid_at_entry ? "Y" : "N", "Advance (KSh)": r.advance,
                "Sale date": r.payout?.sale_date ?? "", "Final sale weight (kg)": r.payout?.final_sale_weight ?? "", "Sale price (KSh)": r.payout?.sale_price ?? "",
                "Allocated costs (KSh)": r.allocatedCosts, "Profit (KSh)": r.waterfall?.grossProfit ?? "", "Member share (KSh)": r.waterfall?.memberShare ?? "",
                "ASALvest share (KSh)": r.waterfall?.asalvestShare ?? "", "Total payout to member (KSh)": r.waterfall?.totalPayout ?? "",
                "M-Pesa ref": r.payout?.mpesa_ref ?? "", "Paid? (Y/N)": r.payout?.is_paid ? "Y" : "N",
              }))}
            />
          </>
        }
      />
      <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-4">
        <StatCard label="Sales recorded" value={sold.length} sub={`${list.length - sold.length} still on feed`} />
        <StatCard label="Total sales" value={fmtKsh(sold.reduce((s, r) => s + r.waterfall!.salePrice, 0))} />
        <StatCard label="Paid to members" value={fmtKsh(sold.filter((r) => r.payout?.is_paid).reduce((s, r) => s + r.waterfall!.totalPayout, 0))} />
        <StatCard label="Still owed to members" value={fmtKsh(unpaid.reduce((s, r) => s + r.waterfall!.totalPayout, 0))} tone={unpaid.length ? "alert" : "default"} sub={`${unpaid.length} unpaid`} />
      </div>
      <PayoutTable
        today={today}
        rows={list.map((r) => ({
          animalId: r.id, cycleId: r.cycle_id, tag: r.tag_id, owner: r.member?.full_name ?? "", phone: r.member?.phone ?? "", coop: r.cooperative?.name ?? "",
          status: r.status, entryValue: Number(r.entry_value), paidAtEntry: r.paid_at_entry, advance: r.advance, allocatedCosts: r.allocatedCosts,
          latestWeight: r.perf.latestWeight, projectedSale: r.perf.projectedSale, memberPct: Number(r.cycle.member_share_pct), asalvestPct: Number(r.cycle.asalvest_share_pct),
          sale_date: r.payout?.sale_date ?? "", final_sale_weight: r.payout?.final_sale_weight != null ? String(r.payout.final_sale_weight) : "",
          sale_price: r.payout?.sale_price != null ? String(r.payout.sale_price) : "", mpesa_ref: r.payout?.mpesa_ref ?? "", is_paid: !!r.payout?.is_paid,
        }))}
      />
      <div className="mt-4 rounded-lg bg-brand-soft p-4 text-sm text-slate-700">
        <b>How the payout is worked out:</b> Profit = sale price − entry value − allocated costs. If profit is above zero, the member gets{" "}
        {cycleId !== "all" ? `${Math.round(Number(cycles.find((c) => c.id === cycleId)?.member_share_pct) * 100)}%` : "their share"} and ASALvest the rest.
        If there is no profit, ASALvest takes nothing. Member payout = entry value − any advance already paid + member profit share.
      </div>
    </>
  );
}
