import { CoopDashboardView } from "@/views/coop-dashboard";
import { requireProfile } from "@/lib/auth/session";
import { loadCoopAnimals } from "@/lib/data/coop";

export default async function CoopDashboard() {
  const { supabase, profile } = await requireProfile("cooperative_user");
  return <CoopDashboardView coopName={profile.cooperative?.name} animals={await loadCoopAnimals(supabase)} />;
}
