import { SettingsView, type Person } from "@/views/settings";
import { createClient } from "@/lib/supabase/server";
import { loadCooperatives } from "@/lib/data/herd";
import { addCooperative, createLogin, resetPassword } from "./actions";

export default async function SettingsPage() {
  const supabase = await createClient();
  const [coops, { data: people }] = await Promise.all([
    loadCooperatives(supabase),
    supabase.from("profiles").select("id, full_name, email, role, cooperative:cooperatives(name)").order("role").order("email"),
  ]);
  return <SettingsView coops={coops} people={(people ?? []) as unknown as Person[]} addCooperative={addCooperative} createLogin={createLogin} resetPassword={resetPassword} />;
}
