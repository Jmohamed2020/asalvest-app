import { CostAnalysisView } from "@/views/report-cost-analysis";
import { createClient } from "@/lib/supabase/server";
import { loadHerd, loadCycles, pickCycle } from "@/lib/data/herd";

export default async function CostAnalysis({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const supabase = await createClient();
  const sp = await searchParams;
  const cycles = await loadCycles(supabase);
  const cycleId = pickCycle(cycles, sp.cycle);
  const { rows, costs, basis } = await loadHerd(supabase, cycleId);
  return <CostAnalysisView cycles={cycles} cycleId={cycleId} rows={rows} costs={costs} basis={basis} />;
}
