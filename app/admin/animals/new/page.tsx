import { AdminIntakeView } from "@/views/intake";
import { createClient } from "@/lib/supabase/server";
import { loadCooperatives, loadCycles } from "@/lib/data/herd";
import { registerAnimal } from "@/lib/actions/intake";
import { nairobiToday } from "@/lib/calc";

export default async function AdminIntakePage() {
  const supabase = await createClient();
  const [coops, cycles, { data: members }] = await Promise.all([
    loadCooperatives(supabase),
    loadCycles(supabase),
    supabase.from("members").select("id, full_name, phone, cooperative_id, national_id").order("full_name"),
  ]);
  return <AdminIntakeView members={members ?? []} coops={coops} cycles={cycles} today={nairobiToday()} registerAnimal={registerAnimal} />;
}
