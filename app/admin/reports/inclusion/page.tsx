import { InclusionView } from "@/views/report-inclusion";
import { createClient } from "@/lib/supabase/server";
import { loadHerd, loadCycles, pickCycle } from "@/lib/data/herd";

export default async function InclusionReport({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const supabase = await createClient();
  const sp = await searchParams;
  const cycles = await loadCycles(supabase);
  const cycleId = pickCycle(cycles, sp.cycle ?? "all");
  const { rows } = await loadHerd(supabase, cycleId);
  return <InclusionView cycles={cycles} cycleId={cycleId} rows={rows} />;
}
