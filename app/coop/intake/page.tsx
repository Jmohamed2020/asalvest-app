import { CoopIntakeView } from "@/views/intake";
import { requireProfile } from "@/lib/auth/session";
import { registerAnimal } from "@/lib/actions/intake";
import { nairobiToday } from "@/lib/calc";

export default async function CoopIntakePage() {
  const { supabase, profile } = await requireProfile("cooperative_user");
  const [{ data: members }, { data: cycles }] = await Promise.all([
    supabase.from("members").select("id, full_name, phone, cooperative_id, national_id").order("full_name"),
    supabase.rpc("cycle_names"),
  ]);
  const current = (cycles as { name: string; is_current: boolean; entry_price_per_kg: number }[] | null)?.find((c) => c.is_current);
  return <CoopIntakeView members={members ?? []} coopName={profile.cooperative?.name} current={current} today={nairobiToday()} registerAnimal={registerAnimal} />;
}
