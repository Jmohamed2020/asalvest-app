import { PayoutsView } from "@/views/payouts";
import { createClient } from "@/lib/supabase/server";
import { loadHerd, loadCycles, pickCycle } from "@/lib/data/herd";
import { savePayout } from "./actions";

export default async function PayoutsPage({ searchParams }: { searchParams: Promise<{ cycle?: string }> }) {
  const supabase = await createClient();
  const sp = await searchParams;
  const cycles = await loadCycles(supabase);
  const cycleId = pickCycle(cycles, sp.cycle);
  const { rows, today } = await loadHerd(supabase, cycleId);
  return <PayoutsView cycles={cycles} cycleId={cycleId} rows={rows} today={today} savePayout={savePayout} />;
}
