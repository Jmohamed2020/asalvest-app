import { PageHeader } from "@/components/shell/portal-shell";
import { Card, CardContent } from "@/components/ui/card";
import { IntakeForm } from "@/components/intake-form";
import { createClient } from "@/lib/supabase/server";
import { loadCooperatives, loadCycles } from "@/lib/data/herd";
import { nairobiToday } from "@/lib/calc";

export default async function AdminIntakePage() {
  const supabase = await createClient();
  const [coops, cycles, { data: members }] = await Promise.all([
    loadCooperatives(supabase),
    loadCycles(supabase),
    supabase.from("members").select("id, full_name, phone, cooperative_id, national_id").order("full_name"),
  ]);
  const current = cycles.find((c) => c.is_current) ?? cycles[cycles.length - 1];
  return (
    <>
      <PageHeader title="Register an animal" description="Register a member's animal into any cooperative and cycle." />
      <Card>
        <CardContent className="pt-5">
          <IntakeForm members={members ?? []} cooperatives={coops} cycles={cycles} defaultPrice={Number(current?.entry_price_per_kg ?? 200)} today={nairobiToday()} />
        </CardContent>
      </Card>
    </>
  );
}
