import { PnlView } from "@/views/report-pnl";
import { createClient } from "@/lib/supabase/server";
import { loadHerd, loadCycles, pickCycle } from "@/lib/data/herd";

export default async function PnlReport({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const supabase = await createClient();
  const sp = await searchParams;
  const cycles = await loadCycles(supabase);
  const cycleId = pickCycle(cycles, sp.cycle ?? "all");
  const { rows, costs } = await loadHerd(supabase, cycleId);
  return <PnlView cycles={cycles} cycleId={cycleId} rows={rows} costs={costs} sp={sp} />;
}
