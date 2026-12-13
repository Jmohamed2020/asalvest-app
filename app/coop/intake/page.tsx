import { PageHeader } from "@/components/shell/portal-shell";
import { Card, CardContent } from "@/components/ui/card";
import { IntakeForm } from "@/components/intake-form";
import { requireProfile } from "@/lib/auth/session";
import { nairobiToday } from "@/lib/calc";

export default async function CoopIntakePage() {
  const { supabase, profile } = await requireProfile("cooperative_user");
  const [{ data: members }, { data: cycles }] = await Promise.all([
    supabase.from("members").select("id, full_name, phone, cooperative_id, national_id").order("full_name"),
    supabase.rpc("cycle_names"),
  ]);
  const current = (cycles as { name: string; is_current: boolean; entry_price_per_kg: number }[] | null)?.find((c) => c.is_current);
  return (
    <>
      <PageHeader
        title="Register an animal"
        description={current ? `New animals go into ${current.name}.` : "No current cycle is set yet – ask ASALvest before registering."}
      />
      <Card>
        <CardContent className="pt-5">
          <IntakeForm members={members ?? []} coopName={profile.cooperative?.name} defaultPrice={Number(current?.entry_price_per_kg ?? 200)} today={nairobiToday()} />
        </CardContent>
      </Card>
    </>
  );
}
