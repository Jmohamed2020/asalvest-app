import { PageHeader } from "@/components/shell/portal-shell";
import { Card, CardContent } from "@/components/ui/card";
import { IntakeForm } from "@/components/intake-form";
import type { FormAction } from "./types";

type MemberOpt = { id: string; full_name: string; phone: string; cooperative_id: string; national_id: string | null };

export function CoopIntakeView({ members, coopName, current, today, registerAnimal }: {
  members: MemberOpt[]; coopName?: string; current?: { name: string; entry_price_per_kg: number }; today: string; registerAnimal: FormAction;
}) {
  return (
    <>
      <PageHeader
        title="Register an animal"
        description={current ? `New animals go into ${current.name}.` : "No current cycle is set yet – ask ASALvest before registering."}
      />
      <Card>
        <CardContent className="pt-5">
          <IntakeForm members={members} coopName={coopName} defaultPrice={Number(current?.entry_price_per_kg ?? 200)} today={today} registerAnimal={registerAnimal} />
        </CardContent>
      </Card>
    </>
  );
}

export function AdminIntakeView({ members, coops, cycles, today, registerAnimal }: {
  members: MemberOpt[]; coops: { id: string; name: string }[]; cycles: { id: string; name: string; is_current: boolean; entry_price_per_kg: number }[]; today: string; registerAnimal: FormAction;
}) {
  const current = cycles.find((c) => c.is_current) ?? cycles[cycles.length - 1];
  return (
    <>
      <PageHeader title="Register an animal" description="Register a member's animal into any cooperative and cycle." />
      <Card>
        <CardContent className="pt-5">
          <IntakeForm members={members} cooperatives={coops} cycles={cycles} defaultPrice={Number(current?.entry_price_per_kg ?? 200)} today={today} registerAnimal={registerAnimal} />
        </CardContent>
      </Card>
    </>
  );
}
