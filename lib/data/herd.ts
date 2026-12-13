import type { SupabaseClient } from "@supabase/supabase-js";
import { buildHerd, herdKpis, nairobiToday, type CycleSettings, type RawAnimal, type CostRow, type PayoutRecord, type WeightEntry } from "@/lib/calc";
import { fetchAll } from "./fetch-all";
import type { CycleRow, CostLedgerRow } from "./types";
export type { CycleRow, CostLedgerRow } from "./types";
export { pickCycle } from "./types";

export async function loadCycles(supabase: SupabaseClient): Promise<CycleRow[]> {
  const { data, error } = await supabase.from("cycles").select("*").order("start_date", { ascending: true, nullsFirst: false });
  if (error) throw new Error(error.message);
  return (data ?? []) as CycleRow[];
}

/** Loads every animal, weighing, payout and cost for one cycle (or all) and runs the formulas. */
export async function loadHerd(supabase: SupabaseClient, cycleId: string) {
  const cycles = await loadCycles(supabase);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const inCycle = (q: any, col: string) => (cycleId === "all" ? q : q.eq(col, cycleId));

  const [animals, weights, payouts, costs, claims] = await Promise.all([
    fetchAll<RawAnimal>((f, t) =>
      inCycle(
        supabase.from("animals").select("*, member:members(id, full_name, phone, national_id, gender, is_youth), cooperative:cooperatives(id, name)"),
        "cycle_id",
      ).order("tag_id").range(f, t) as never,
    ),
    fetchAll<WeightEntry & { animal_id: string }>((f, t) =>
      inCycle(supabase.from("weight_logs").select("animal_id, day_number, weight_kg, animals!inner(cycle_id)"), "animals.cycle_id").order("id").range(f, t) as never,
    ),
    fetchAll<PayoutRecord & { animal_id: string }>((f, t) =>
      inCycle(supabase.from("payouts").select("*, animals!inner(cycle_id)"), "animals.cycle_id").order("id").range(f, t) as never,
    ),
    fetchAll<CostLedgerRow>((f, t) => inCycle(supabase.from("cycle_costs").select("*"), "cycle_id").order("cost_date", { ascending: false }).range(f, t) as never),
    fetchAll<{ animal_id: string; claim_payout: number }>((f, t) =>
      inCycle(supabase.from("health_insurance_logs").select("animal_id, claim_payout, animals!inner(cycle_id)").gt("claim_payout", 0), "animals.cycle_id").order("id").range(f, t) as never,
    ),
  ]);

  const today = nairobiToday();
  const { rows, basis } = buildHerd({ cycles, animals, weights, payouts, costs, claims, today });
  return { cycles, rows, costs, basis, kpis: herdKpis(rows, costs), today };
}

export async function loadCooperatives(supabase: SupabaseClient) {
  const { data } = await supabase.from("cooperatives").select("id, name, county, contact_phone").order("name");
  return (data ?? []) as { id: string; name: string; county: string; contact_phone: string | null }[];
}
