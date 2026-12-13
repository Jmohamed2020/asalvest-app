import { AnimalsView } from "@/views/animals";
import { createClient } from "@/lib/supabase/server";
import { loadCooperatives, loadHerd, loadCycles, pickCycle } from "@/lib/data/herd";
import { addHealthLog, deleteHealthLog, saveWeights, updateAnimal } from "./actions";

type SP = { cycle?: string; q?: string; coop?: string; status?: string; sex?: string; tag?: string };

export default async function AnimalsPage({ searchParams }: { searchParams: Promise<SP> }) {
  const supabase = await createClient();
  const sp = await searchParams;
  const cycles = await loadCycles(supabase);
  let requested = sp.cycle;
  if (sp.tag && !requested) {
    // Opening a tag directly: show the cycle that animal belongs to.
    const { data } = await supabase.from("animals").select("cycle_id").eq("tag_id", sp.tag).maybeSingle();
    requested = data?.cycle_id;
  }
  const cycleId = pickCycle(cycles, requested);
  const [{ rows }, coops] = await Promise.all([loadHerd(supabase, cycleId), loadCooperatives(supabase)]);
  const selected = sp.tag ? rows.find((r) => r.tag_id === sp.tag) : undefined;
  let drawer;
  if (selected) {
    const [{ data: logs }, { data: audit }] = await Promise.all([
      supabase.from("health_insurance_logs").select("*").eq("animal_id", selected.id).order("event_date", { ascending: false }),
      supabase.from("audit_logs").select("*").eq("animal_id", selected.id).order("created_at", { ascending: false }).limit(50),
    ]);
    drawer = { logs: logs ?? [], audit: audit ?? [] };
  }
  return (
    <AnimalsView
      cycles={cycles} cycleId={cycleId} rows={rows} coops={coops} sp={sp} drawer={drawer}
      saveWeights={saveWeights} drawerActions={{ updateAnimal, addHealthLog, deleteHealthLog }}
    />
  );
}
