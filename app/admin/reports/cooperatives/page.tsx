import { CoopReportView } from "@/views/report-cooperatives";
import { createClient } from "@/lib/supabase/server";
import { loadHerd, loadCycles, pickCycle } from "@/lib/data/herd";

export default async function CoopReport({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const supabase = await createClient();
  const sp = await searchParams;
  const cycles = await loadCycles(supabase);
  const cycleId = pickCycle(cycles, sp.cycle);
  const { rows } = await loadHerd(supabase, cycleId);
  return <CoopReportView cycles={cycles} cycleId={cycleId} rows={rows} />;
}
