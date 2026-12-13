import Link from "next/link";
import { PageHeader } from "@/components/shell/portal-shell";
import { CycleSelect } from "@/components/cycle-select";
import { ActionForm } from "@/components/action-form";
import { ExportCsvButton } from "@/components/export-buttons";
import { StatCard } from "@/components/stat-card";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, Input, Select } from "@/components/ui/form";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { buttonVariants } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/server";
import { loadHerd, loadCycles, pickCycle } from "@/lib/data/herd";
import { COST_CATEGORIES } from "@/lib/constants";
import { nairobiToday } from "@/lib/calc";
import { fmtDate, fmtKsh, fmtNum } from "@/lib/utils";
import { addCost, deleteCost } from "./actions";

export default async function CostsPage({ searchParams }: { searchParams: Promise<{ cycle?: string; category?: string; month?: string }> }) {
  const supabase = await createClient();
  const sp = await searchParams;
  const cycles = await loadCycles(supabase);
  const cycleId = pickCycle(cycles, sp.cycle);
  const { costs, basis, rows } = await loadHerd(supabase, cycleId);
  const cycleName = new Map(cycles.map((c) => [c.id, c.name]));

  const ledger = costs.filter((c) => (!sp.category || c.category === sp.category) && (!sp.month || c.cost_date.startsWith(sp.month)));
  const total = costs.reduce((s, c) => s + Number(c.amount), 0);
  const filteredTotal = ledger.reduce((s, c) => s + Number(c.amount), 0);
  const months = [...new Set(costs.map((c) => c.cost_date.slice(0, 7)))].sort().reverse();

  const cycleBases = cycleId === "all" ? Object.values(basis) : basis[cycleId] ? [basis[cycleId]] : [];
  const heads = cycleBases.reduce((s, b) => s + b.eligibleHeads, 0);
  const days = cycleBases.reduce((s, b) => s + b.eligibleAnimalDays, 0);
  const method = cycleId === "all" ? null : cycles.find((c) => c.id === cycleId)?.cost_allocation_method;

  return (
    <>
      <PageHeader
        title="Cycle Costs"
        description="Record every shilling spent. Costs are shared out to the animals automatically for the payout calculation."
        actions={
          <>
            <CycleSelect cycles={cycles} value={cycleId} />
            <ExportCsvButton
              filename="cycle-costs"
              rows={ledger.map((c) => ({ Date: c.cost_date, Cycle: cycleName.get(c.cycle_id), Category: c.category, Description: c.description, "Amount (KSh)": c.amount, "Paid by / M-Pesa ref": c.paid_by_ref, Notes: c.notes }))}
            />
          </>
        }
      />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <StatCard label="Total cycle costs" value={fmtKsh(total)} />
        <StatCard label="Animals sharing costs" value={heads} sub="Active + sold (deaths excluded)" />
        <StatCard
          label="Allocated cost per head"
          value={fmtKsh(heads ? total / heads : null)}
          sub={method === "animal_days" ? `By days on feed: ${fmtKsh(days ? total / days : null)} per animal-day` : "Total costs ÷ active + sold animals"}
        />
        <StatCard label="Cost per head per day" value={fmtKsh(days ? total / days : null)} sub={`${fmtNum(days)} animal-days on feed`} />
      </div>
      {method === "animal_days" && (
        <p className="mt-2 text-xs text-slate-500">This cycle shares costs by days on feed, so animals that stayed longer carry more of the cost. Change this on Cycle Assumptions.</p>
      )}

      <div className="mt-5 grid gap-5 lg:grid-cols-[360px_1fr]">
        <Card className="self-start">
          <CardHeader><CardTitle>Record a cost</CardTitle></CardHeader>
          <CardContent>
            <ActionForm action={addCost} submitLabel="Add cost" resetOnSuccess>
              <Field label="Cycle">
                <Select name="cycle_id" defaultValue={cycleId === "all" ? cycles.find((c) => c.is_current)?.id : cycleId}>
                  {cycles.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </Select>
              </Field>
              <Field label="Date"><Input type="date" name="cost_date" defaultValue={nairobiToday()} required /></Field>
              <Field label="Category">
                <Select name="category" defaultValue="Feed & Fodder">{COST_CATEGORIES.map((c) => <option key={c}>{c}</option>)}</Select>
              </Field>
              <Field label="Description"><Input name="description" placeholder="e.g. Hay + concentrate, week 1" required /></Field>
              <Field label="Amount (KSh)"><Input type="number" name="amount" min={0} step="1" required /></Field>
              <Field label="Paid by / M-Pesa ref"><Input name="paid_by_ref" /></Field>
              <Field label="Receipt / notes"><Input name="notes" /></Field>
            </ActionForm>
          </CardContent>
        </Card>

        <div>
          <form className="no-print mb-3 flex flex-wrap gap-2">
            <input type="hidden" name="cycle" value={cycleId} />
            <Select name="category" defaultValue={sp.category ?? ""} className="w-52">
              <option value="">All categories</option>
              {COST_CATEGORIES.map((c) => <option key={c}>{c}</option>)}
            </Select>
            <Select name="month" defaultValue={sp.month ?? ""} className="w-40">
              <option value="">All months</option>
              {months.map((m) => <option key={m} value={m}>{new Date(m + "-01T00:00:00Z").toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" })}</option>)}
            </Select>
            <button className={buttonVariants({ variant: "outline" })}>Filter</button>
            {(sp.category || sp.month) && <Link className={buttonVariants({ variant: "ghost" })} href={`/admin/costs?cycle=${cycleId}`}>Clear</Link>}
          </form>
          <Table>
            <THead>
              <TR><TH>Date</TH>{cycleId === "all" && <TH>Cycle</TH>}<TH>Category</TH><TH>Description</TH><TH className="text-right">Amount</TH><TH>Paid by / ref</TH><TH></TH></TR>
            </THead>
            <TBody>
              {ledger.map((c) => (
                <TR key={c.id}>
                  <TD>{fmtDate(c.cost_date)}</TD>
                  {cycleId === "all" && <TD>{cycleName.get(c.cycle_id)}</TD>}
                  <TD>{c.category}</TD>
                  <TD className="whitespace-normal">{c.description}{c.notes && <div className="text-xs text-slate-500">{c.notes}</div>}</TD>
                  <TD className="text-right tabular-nums">{fmtKsh(c.amount)}</TD>
                  <TD>{c.paid_by_ref}</TD>
                  <TD>
                    <form action={deleteCost}>
                      <input type="hidden" name="id" value={c.id} />
                      <button className="text-xs text-red-600 hover:underline">Delete</button>
                    </form>
                  </TD>
                </TR>
              ))}
              <TR className="bg-slate-50 font-semibold">
                <TD colSpan={cycleId === "all" ? 4 : 3}>Total{ledger.length !== costs.length ? " (filtered)" : ""}</TD>
                <TD className="text-right">{fmtKsh(filteredTotal)}</TD>
                <TD colSpan={2}></TD>
              </TR>
            </TBody>
          </Table>
          {rows.length === 0 && <p className="mt-2 text-xs text-slate-500">No animals in this cycle yet, so costs cannot be shared out.</p>}
        </div>
      </div>
    </>
  );
}
