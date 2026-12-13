import type { SupabaseClient } from "@supabase/supabase-js";
import { advancePaid, animalPerformance, settlementWaterfall, num, type CycleSettings, type PayoutRecord, type RawAnimal } from "@/lib/calc";

export interface StatementData {
  animal: RawAnimal & { created_at: string };
  member: { full_name: string; phone: string; national_id: string | null; gender: string; is_youth: boolean };
  cooperative: { name: string; county: string };
  cycle: CycleSettings;
  weights: { day_number: number; weight_kg: number; weighed_on: string | null }[];
  health: { id: string; log_type: string; event_date: string; description: string | null; vet_name: string | null; cost: number; incident_cause: string | null; claim_payout: number }[];
  payout: (PayoutRecord & { paid_on: string | null }) | null;
  allocation: { method: string; share_of_cycle_costs: number; allocated_total: number; by_category: { category: string; amount: number }[] };
}

/** Loads one animal's statement through the secure database function and runs the formulas. */
export async function loadStatement(supabase: SupabaseClient, tag: string) {
  const { data, error } = await supabase.rpc("member_statement", { p_tag: tag });
  if (error || !data) return null;
  const s = data as StatementData;

  const perf = animalPerformance(s.animal, s.weights, s.cycle, s.animal.status === "Sold" ? s.payout : null);
  const advance = advancePaid(s.animal);
  const frozen = s.payout?.is_paid && s.payout.allocated_costs_snapshot != null;
  const allocatedCosts = frozen ? num(s.payout!.allocated_costs_snapshot) : num(s.allocation.allocated_total);
  // If the payout was frozen at a different total, scale the category lines to match.
  const scale = num(s.allocation.allocated_total) > 0 ? allocatedCosts / num(s.allocation.allocated_total) : 0;
  const costLines = s.allocation.by_category.map((c) => ({ category: c.category, amount: Math.round(num(c.amount) * scale * 100) / 100 }));

  const waterfall =
    s.payout?.sale_price != null
      ? settlementWaterfall({
          salePrice: num(s.payout.sale_price),
          entryValue: num(s.animal.entry_value),
          allocatedCosts,
          advance,
          memberSharePct: num(s.cycle.member_share_pct),
          asalvestSharePct: num(s.cycle.asalvest_share_pct),
        })
      : null;

  let photoUrl: string | null = null;
  if (s.animal.photo_path) {
    const { data: signed } = await supabase.storage.from("animal-photos").createSignedUrl(s.animal.photo_path, 3600);
    photoUrl = signed?.signedUrl ?? null;
  }
  return { ...s, perf, advance, allocatedCosts, costLines, waterfall, photoUrl };
}
export type LoadedStatement = NonNullable<Awaited<ReturnType<typeof loadStatement>>>;
