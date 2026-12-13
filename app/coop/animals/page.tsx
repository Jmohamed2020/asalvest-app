import { CoopAnimalsView } from "@/views/coop-animals";
import { requireProfile } from "@/lib/auth/session";
import { loadCoopAnimals } from "@/lib/data/coop";

export default async function CoopAnimalsPage({ searchParams }: { searchParams: Promise<{ q?: string; status?: string }> }) {
  const { supabase } = await requireProfile("cooperative_user");
  return <CoopAnimalsView all={await loadCoopAnimals(supabase)} sp={await searchParams} />;
}
