import type { SupabaseClient } from "@supabase/supabase-js";
import { fetchAll } from "./fetch-all";

export interface CoopAnimal {
  id: string;
  tag_id: string;
  breed: string;
  sex_class: string;
  entry_date: string;
  entry_weight: number;
  entry_value: number;
  status: "Active" | "Sold" | "Died";
  cycle_id: string;
  member: { full_name: string; phone: string; gender: string; is_youth: boolean } | null;
  weight_logs: { day_number: number; weight_kg: number }[];
  payouts: { sale_date: string | null; final_sale_weight: number | null; is_paid: boolean } | null;
}

/** Everything a cooperative may see: their own animals (the database enforces this). */
export async function loadCoopAnimals(supabase: SupabaseClient) {
  const animals = await fetchAll<CoopAnimal>((f, t) =>
    supabase
      .from("animals")
      .select("id, tag_id, breed, sex_class, entry_date, entry_weight, entry_value, status, cycle_id, member:members(full_name, phone, gender, is_youth), weight_logs(day_number, weight_kg), payouts(sale_date, final_sale_weight, is_paid)")
      .order("tag_id")
      .range(f, t) as never,
  );
  return animals.map((a) => {
    const ws = [...(a.weight_logs ?? [])].sort((x, y) => x.day_number - y.day_number);
    const last = ws[ws.length - 1];
    const latest = a.status === "Sold" && a.payouts?.final_sale_weight ? Number(a.payouts.final_sale_weight) : last ? Number(last.weight_kg) : Number(a.entry_weight);
    return { ...a, latestWeight: latest, latestDay: last?.day_number ?? null, gain: latest - Number(a.entry_weight) };
  });
}
