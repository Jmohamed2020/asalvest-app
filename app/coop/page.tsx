import Link from "next/link";
import { PageHeader } from "@/components/shell/portal-shell";
import { StatCard } from "@/components/stat-card";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/badge";
import { requireProfile } from "@/lib/auth/session";
import { loadCoopAnimals } from "@/lib/data/coop";
import { fmtDate, fmtKsh, fmtNum } from "@/lib/utils";

export default async function CoopDashboard() {
  const { supabase, profile } = await requireProfile("cooperative_user");
  const animals = await loadCoopAnimals(supabase);
  const active = animals.filter((a) => a.status === "Active").length;
  const sold = animals.filter((a) => a.status === "Sold").length;
  const totalEntry = animals.reduce((s, a) => s + Number(a.entry_value), 0);
  const recent = [...animals].sort((a, b) => b.entry_date.localeCompare(a.entry_date)).slice(0, 5);

  return (
    <>
      <PageHeader
        title={`Karibu, ${profile.cooperative?.name}`}
        description="Your members' animals in the ASALvest feedlot."
        actions={<Link href="/coop/intake" className={buttonVariants({ size: "lg" })}>+ Register animal</Link>}
      />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <StatCard label="Animals registered" value={animals.length} />
        <StatCard label="Active in feedlot" value={active} />
        <StatCard label="Sold" value={sold} />
        <StatCard label="Total entry value" value={fmtKsh(totalEntry)} />
      </div>
      <Card className="mt-5">
        <CardHeader><CardTitle>Recently registered</CardTitle></CardHeader>
        <CardContent>
          {recent.length === 0 ? (
            <p className="text-sm text-slate-500">No animals yet. Tap “Register animal” to add the first one.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {recent.map((a) => (
                <li key={a.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                  <div>
                    <Link href={`/coop/statement/${encodeURIComponent(a.tag_id)}`} className="font-semibold text-brand underline-offset-2 hover:underline">{a.tag_id}</Link>
                    <span className="ml-2 text-slate-600">{a.member?.full_name}</span>
                    <div className="text-xs text-slate-500">Entered {fmtDate(a.entry_date)} · now {fmtNum(a.latestWeight)} kg</div>
                  </div>
                  <StatusBadge status={a.status} />
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </>
  );
}
