import { CostsView } from "@/views/costs";
import { createClient } from "@/lib/supabase/server";
import { loadHerd, loadCycles, pickCycle } from "@/lib/data/herd";
import { addCost, deleteCost } from "./actions";

export default async function CostsPage({ searchParams }: { searchParams: Promise<{ cycle?: string; category?: string; month?: string }> }) {
  const supabase = await createClient();
  const sp = await searchParams;
  const cycles = await loadCycles(supabase);
  const cycleId = pickCycle(cycles, sp.cycle);
  const { costs, basis, rows } = await loadHerd(supabase, cycleId);
  return <CostsView cycles={cycles} cycleId={cycleId} costs={costs} basis={basis} rows={rows} sp={sp} addCost={addCost} deleteCost={deleteCost} />;
}
