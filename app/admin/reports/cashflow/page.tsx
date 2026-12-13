import { CashflowView } from "@/views/report-cashflow";
import { createClient } from "@/lib/supabase/server";
import { loadHerd, loadCycles, pickCycle } from "@/lib/data/herd";

export default async function CashflowReport({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const supabase = await createClient();
  const sp = await searchParams;
  const cycles = await loadCycles(supabase);
  const cycleId = pickCycle(cycles, sp.cycle ?? "all");
  const { rows, today } = await loadHerd(supabase, cycleId);
  return <CashflowView cycles={cycles} cycleId={cycleId} rows={rows} today={today} />;
}
