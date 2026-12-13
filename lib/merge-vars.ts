import type { HerdRow } from "@/lib/calc";
import type { MergeVars } from "@/lib/templates";

export function mergeVarsFor(r: HerdRow): MergeVars {
  return {
    name: r.member?.full_name ?? "",
    tag: r.tag_id,
    entry_weight: Number(r.entry_weight),
    latest_weight: r.perf.latestWeight,
    total_gain: r.perf.totalGain,
    projected_sale: r.perf.projectedSale,
    sale_price: r.waterfall?.salePrice ?? null,
    member_share: r.waterfall?.memberShare ?? null,
    total_payout: r.waterfall?.totalPayout ?? null,
    mpesa_ref: r.payout?.mpesa_ref ?? null,
  };
}
