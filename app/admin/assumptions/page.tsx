import Link from "next/link";
import { PageHeader } from "@/components/shell/portal-shell";
import { CycleSelect } from "@/components/cycle-select";
import { ActionForm } from "@/components/action-form";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, Input, Select } from "@/components/ui/form";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { buttonVariants } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/server";
import { loadCycles, pickCycle, type CycleRow } from "@/lib/data/herd";
import { sensitivityGrid, unitEconomics, effectivePricePerLiveKg } from "@/lib/calc";
import { fmtKsh, fmtNum, fmtPct, cn } from "@/lib/utils";
import { saveCycle } from "./actions";

const p100 = (v: number | undefined) => (v == null ? "" : String(Math.round(Number(v) * 10000) / 100));

export default async function AssumptionsPage({ searchParams }: { searchParams: Promise<{ cycle?: string; new?: string }> }) {
  const supabase = await createClient();
  const sp = await searchParams;
  const cycles = await loadCycles(supabase);
  const isNew = sp.new === "1" || cycles.length === 0;
  const cycleId = isNew ? null : pickCycle(cycles, sp.cycle === "all" ? undefined : sp.cycle);
  const c: Partial<CycleRow> = cycleId
    ? cycles.find((x) => x.id === cycleId)!
    : {
        name: `Cycle ${cycles.length + 1}`, length_days: 90, planned_head_count: 50, target_adg: 1.5, entry_price_per_kg: 200,
        sale_price_per_kg: 278, pricing_basis: "live", dressing_pct: 0.55, shrinkage_pct: 0.03, member_share_pct: 0.7,
        asalvest_share_pct: 0.3, mortality_provision_pct: 0.02, cost_allocation_method: "per_head", modelled_entry_weight: 300,
        budget_feed_vet_per_head: 24750, budget_fixed_fees_per_head: 12800, status: "Planning", is_current: false,
      };

  const ue = !isNew ? unitEconomics(c as CycleRow) : null;
  const grid = !isNew ? sensitivityGrid(c as CycleRow) : null;

  return (
    <>
      <PageHeader
        title="Cycle Assumptions"
        description="The settings for each cycle (the yellow cells in the tracker). Every calculation in the app uses these."
        actions={
          <>
            {!isNew && <CycleSelect cycles={cycles} value={cycleId!} allowAll={false} />}
            <Link href="/admin/assumptions?new=1" className={buttonVariants({ variant: isNew ? "default" : "outline", size: "sm" })}>
              + New cycle
            </Link>
          </>
        }
      />
      <div className="grid gap-5 lg:grid-cols-[1fr_380px]">
        <Card>
          <CardHeader>
            <CardTitle>{isNew ? "Create a new cycle" : `Settings for ${c.name}`}</CardTitle>
            <CardDescription>Percentages are typed as whole numbers, e.g. 70 for 70%.</CardDescription>
          </CardHeader>
          <CardContent>
            <ActionForm action={saveCycle} submitLabel={isNew ? "Create cycle" : "Save settings"} key={cycleId ?? "new"}>
              {cycleId && <input type="hidden" name="id" value={cycleId} />}
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <Field label="Cycle name"><Input name="name" defaultValue={c.name} required /></Field>
                <Field label="Cycle start date"><Input name="start_date" type="date" defaultValue={c.start_date ?? ""} /></Field>
                <Field label="Cycle length (days)"><Input name="length_days" type="number" min={1} defaultValue={c.length_days} /></Field>
                <Field label="Planned head count"><Input name="planned_head_count" type="number" min={0} defaultValue={c.planned_head_count} /></Field>
                <Field label="Target ADG (kg/day)"><Input name="target_adg" type="number" step="0.01" defaultValue={c.target_adg} /></Field>
                <Field label="Default entry buy price (KSh/kg)"><Input name="entry_price_per_kg" type="number" step="0.01" defaultValue={c.entry_price_per_kg} /></Field>
                <Field label="Expected sale price (KSh/kg)" hint="Per kg of live weight, or per kg of carcass if you choose carcass below.">
                  <Input name="sale_price_per_kg" type="number" step="0.01" defaultValue={c.sale_price_per_kg} />
                </Field>
                <Field label="Sale price basis">
                  <Select name="pricing_basis" defaultValue={c.pricing_basis}>
                    <option value="live">Live weight</option>
                    <option value="carcass">Carcass (dressed) weight</option>
                  </Select>
                </Field>
                <Field label="Dressing % (carcass only)"><Input name="dressing_pct" type="number" step="0.1" defaultValue={p100(c.dressing_pct)} /></Field>
                <Field label="Shrinkage % (carcass only)" hint="Weight lost in transport before slaughter."><Input name="shrinkage_pct" type="number" step="0.1" defaultValue={p100(c.shrinkage_pct)} /></Field>
                <Field label="Member profit share %"><Input name="member_share_pct" type="number" step="0.1" defaultValue={p100(c.member_share_pct)} /></Field>
                <Field label="ASALvest profit share %"><Input name="asalvest_share_pct" type="number" step="0.1" defaultValue={p100(c.asalvest_share_pct)} /></Field>
                <Field label="Mortality provision %" hint="Of entry value. Used in the planning model."><Input name="mortality_provision_pct" type="number" step="0.1" defaultValue={p100(c.mortality_provision_pct)} /></Field>
                <Field label="Share costs between animals" hint="Equal share per head, or by days each animal spent on feed.">
                  <Select name="cost_allocation_method" defaultValue={c.cost_allocation_method}>
                    <option value="per_head">Equally per head (active + sold)</option>
                    <option value="animal_days">By days on feed</option>
                  </Select>
                </Field>
                <Field label="Cycle status">
                  <Select name="status" defaultValue={c.status}>
                    <option>Planning</option>
                    <option>Running</option>
                    <option>Closed</option>
                  </Select>
                </Field>
              </div>
              <details className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                <summary className="cursor-pointer text-sm font-medium text-slate-700">Planning model figures (Unit Economics)</summary>
                <div className="mt-3 grid gap-4 sm:grid-cols-3">
                  <Field label="Entry weight modelled (kg)"><Input name="modelled_entry_weight" type="number" defaultValue={c.modelled_entry_weight} /></Field>
                  <Field label="Feedlot & vet cost per head (KSh)"><Input name="budget_feed_vet_per_head" type="number" defaultValue={c.budget_feed_vet_per_head} /></Field>
                  <Field label="Fixed service fees per head (KSh)"><Input name="budget_fixed_fees_per_head" type="number" defaultValue={c.budget_fixed_fees_per_head} /></Field>
                </div>
              </details>
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" name="is_current" defaultChecked={!!c.is_current} className="h-4 w-4 accent-brand" />
                This is the current cycle (new animals registered by cooperatives go into it)
              </label>
            </ActionForm>
          </CardContent>
        </Card>

        {ue && grid && (
          <div className="flex flex-col gap-5">
            <Card>
              <CardHeader>
                <CardTitle>Unit economics – one animal</CardTitle>
                <CardDescription>Planning model from the settings on the left.</CardDescription>
              </CardHeader>
              <CardContent>
                <dl className="divide-y divide-slate-100 text-sm">
                  {[
                    ["Member capital (entry animal)", fmtKsh(ue.memberCapital)],
                    ["Feedlot & veterinary", fmtKsh(ue.feedVet)],
                    ["Fixed service fees", fmtKsh(ue.fixedFees)],
                    ["Mortality provision", fmtKsh(ue.mortalityProvision)],
                    ["Total investment", fmtKsh(ue.totalInvestment), true],
                    ["Finished weight", `${fmtNum(ue.finishedWeight)} kg`],
                    ["Sale price per kg live", fmtKsh(effectivePricePerLiveKg(c as CycleRow))],
                    ["Sale price (exit)", fmtKsh(ue.salePrice)],
                    ["Net profit per animal", fmtKsh(ue.netProfit), true],
                    ["Member share", fmtKsh(ue.memberShare)],
                    ["ASALvest share", fmtKsh(ue.asalvestShare)],
                    ["Return on investment", fmtPct(ue.roi)],
                  ].map(([k, v, strong]) => (
                    <div key={k as string} className={cn("flex justify-between py-1.5", strong && "bg-sand px-2 font-semibold")}>
                      <dt>{k}</dt>
                      <dd>{v}</dd>
                    </div>
                  ))}
                </dl>
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>Profit per animal if gain or price slips</CardTitle>
                <CardDescription>Rows: daily gain. Columns: sale price per kg.</CardDescription>
              </CardHeader>
              <CardContent>
                <Table>
                  <THead>
                    <TR>
                      <TH>ADG</TH>
                      {[240, 255, 278].map((p) => <TH key={p}>KSh {p}</TH>)}
                    </TR>
                  </THead>
                  <TBody>
                    {grid.map((g) => (
                      <TR key={g.adg}>
                        <TD>{g.adg.toFixed(1)} kg/day</TD>
                        {g.values.map((v, i) => (
                          <TD key={i} className={v < 0 ? "font-semibold text-red-700" : "text-emerald-800"}>{fmtNum(v)}</TD>
                        ))}
                      </TR>
                    ))}
                  </TBody>
                </Table>
                <p className="mt-2 text-xs text-slate-500">If the bottom-left is negative, there is no margin of safety.</p>
              </CardContent>
            </Card>
          </div>
        )}
      </div>
    </>
  );
}
