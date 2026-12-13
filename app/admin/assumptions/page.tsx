import { AssumptionsView } from "@/views/assumptions";
import { createClient } from "@/lib/supabase/server";
import { loadCycles, pickCycle } from "@/lib/data/herd";
import { saveCycle } from "./actions";

export default async function AssumptionsPage({ searchParams }: { searchParams: Promise<{ cycle?: string; new?: string }> }) {
  const supabase = await createClient();
  const sp = await searchParams;
  const cycles = await loadCycles(supabase);
  const isNew = sp.new === "1" || cycles.length === 0;
  const cycleId = isNew ? null : pickCycle(cycles, sp.cycle === "all" ? undefined : sp.cycle);
  return <AssumptionsView cycles={cycles} cycleId={cycleId} isNew={isNew} saveCycle={saveCycle} />;
}
