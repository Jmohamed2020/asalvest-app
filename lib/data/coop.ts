import type { SupabaseClient } from "@supabase/supabase-js";
import { fetchAll } from "./fetch-all";
import { shapeCoopAnimals, type CoopAnimal } from "./coop-shape";
export type { ShapedCoopAnimal } from "./coop-shape";

/** Everything a cooperative may see: their own animals (the database enforces this). */
export async function loadCoopAnimals(supabase: SupabaseClient) {
  const animals = await fetchAll<CoopAnimal>((f, t) =>
    supabase
      .from("animals")
      .select("id, tag_id, breed, sex_class, entry_date, entry_weight, entry_value, status, cycle_id, member:members(full_name, phone, gender, is_youth), weight_logs(day_number, weight_kg), payouts(sale_date, final_sale_weight, is_paid)")
      .order("tag_id")
      .range(f, t) as never,
  );
  return shapeCoopAnimals(animals);
}

