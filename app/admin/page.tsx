import { AdminDashboardView } from "@/views/admin-dashboard";
import { createClient } from "@/lib/supabase/server";
import { loadHerd, pickCycle, loadCycles } from "@/lib/data/herd";

export default async function AdminDashboard({ searchParams }: { searchParams: Promise<{ cycle?: string }> }) {
  const supabase = await createClient();
  const sp = await searchParams;
  const cycles = await loadCycles(supabase);
  if (!cycles.length) return <AdminDashboardView cycles={[]} cycleId="all" rows={[]} kpis={null as never} costs={[]} />;
  const cycleId = pickCycle(cycles, sp.cycle);
  const { rows, kpis, costs } = await loadHerd(supabase, cycleId);
  return <AdminDashboardView cycles={cycles} cycleId={cycleId} rows={rows} kpis={kpis} costs={costs} />;
}
