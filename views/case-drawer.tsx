import Link from "next/link";
import { X } from "lucide-react";
import { ActionForm } from "@/components/action-form";
import { StatusBadge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/form";
import { BREEDS, SEX_CLASSES } from "@/lib/constants";
import type { HerdRow } from "@/lib/calc";
import { nairobiToday } from "@/lib/calc";
import { fmtDate, fmtDateTime, fmtKsh, fmtNum } from "@/lib/utils";
import type { FormAction, PlainAction } from "./types";

export interface HealthLog { id: string; log_type: string; event_date: string; description: string | null; vet_name: string | null; cost: number; incident_cause: string | null; claim_payout: number }
export interface AuditLog { id: number | string; created_at: string; changed_by_name: string | null; table_name: string; action: string; changes: Record<string, unknown> | null }
export interface DrawerActions { updateAnimal: FormAction; addHealthLog: FormAction; deleteHealthLog: PlainAction }

const LOG_TYPES = ["Vaccination", "Deworming", "Treatment", "Illness", "Vet Check", "Incident", "Mortality", "Takaful Claim"];
const FIELD_LABELS: Record<string, string> = {
  entry_weight: "Entry weight", entry_price_per_kg: "Buy price/kg", status: "Status", exit_date: "Exit date", weight_kg: "Weight",
  day_number: "Day", coverage_status: "Coverage", takaful_policy_no: "Policy no.", insured_value: "Insured value", sale_price: "Sale price",
  is_paid: "Paid", mpesa_ref: "M-Pesa ref", final_sale_weight: "Sale weight", log_type: "Type", description: "Details", notes: "Notes",
  advance_amount: "Advance", paid_at_entry: "Paid at entry", breed: "Breed", sex_class: "Sex class", entry_date: "Entry date", sale_date: "Sale date",
};

function describeChange(table: string, action: string, changes: Record<string, unknown> | null) {
  const what = { animals: "Animal record", weight_logs: "Weighing", health_insurance_logs: "Vet/Takaful record", payouts: "Sale/payout" }[table] ?? table;
  if (!changes) return `${what} ${action.toLowerCase()}`;
  if (action === "UPDATE") {
    return Object.entries(changes)
      .filter(([k]) => FIELD_LABELS[k])
      .map(([k, v]) => {
        const c = v as { from: unknown; to: unknown };
        return `${FIELD_LABELS[k]}: ${c.from ?? "–"} → ${c.to ?? "–"}`;
      })
      .join("; ") || `${what} updated`;
  }
  const c = changes as Record<string, unknown>;
  if (table === "weight_logs") return `${action === "INSERT" ? "Added" : "Removed"} Day ${c.day_number} weight ${c.weight_kg} kg`;
  if (table === "health_insurance_logs") return `${action === "INSERT" ? "Added" : "Removed"} ${c.log_type} (${c.event_date})`;
  return `${what} ${action === "INSERT" ? "created" : "deleted"}`;
}

export function CaseDrawer({ row, closeHref, logs, audit, actions }: { row: HerdRow; closeHref: string; logs: HealthLog[]; audit: AuditLog[]; actions: DrawerActions }) {
  const { updateAnimal, addHealthLog, deleteHealthLog } = actions;
  return (
    <div className="no-print fixed inset-0 z-40 flex justify-end bg-slate-900/30">
      <Link href={closeHref} scroll={false} className="flex-1" aria-label="Close" />
      <aside className="h-full w-full max-w-xl overflow-y-auto bg-white shadow-2xl">
        <div className="sticky top-0 z-10 flex items-center justify-between border-b bg-white px-5 py-3">
          <div>
            <div className="text-lg font-bold">Tag {row.tag_id} <StatusBadge status={row.status} /></div>
            <div className="text-xs text-slate-500">{row.member?.full_name} · {row.cooperative?.name} · {row.cycle.name}</div>
          </div>
          <div className="flex items-center gap-2">
            <Link href={`/admin/reports/statement?tag=${encodeURIComponent(row.tag_id)}`} className={buttonVariants({ size: "sm", variant: "secondary" })}>Statement</Link>
            <Link href={closeHref} scroll={false} className={buttonVariants({ size: "icon", variant: "ghost" })} aria-label="Close"><X className="h-5 w-5" /></Link>
          </div>
        </div>

        <div className="flex flex-col gap-6 p-5">
          <div className="grid grid-cols-3 gap-2 text-center text-sm">
            <div className="rounded-lg bg-slate-50 p-2"><div className="text-xs text-slate-500">Latest</div><b>{fmtNum(row.perf.latestWeight)} kg</b></div>
            <div className="rounded-lg bg-slate-50 p-2"><div className="text-xs text-slate-500">ADG</div><b>{row.perf.adg != null ? fmtNum(row.perf.adg, 2) : "–"}</b></div>
            <div className="rounded-lg bg-slate-50 p-2"><div className="text-xs text-slate-500">Allocated costs</div><b>{fmtKsh(row.allocatedCosts)}</b></div>
          </div>

          <section>
            <h3 className="mb-3 text-sm font-semibold uppercase tracking-wide text-brand">Animal details, status & Takaful policy</h3>
            <ActionForm action={updateAnimal} submitLabel="Save changes" key={row.id + row.status}>
              <input type="hidden" name="id" value={row.id} />
              <div className="grid grid-cols-2 gap-3">
                <Field label="Status">
                  <Select name="status" defaultValue={row.status}><option>Active</option><option>Sold</option><option>Died</option></Select>
                </Field>
                <Field label="Date sold / died"><Input type="date" name="exit_date" defaultValue={row.exit_date ?? ""} /></Field>
                <Field label="Breed"><Select name="breed" defaultValue={row.breed}>{[...new Set([row.breed, ...BREEDS])].map((b) => <option key={b}>{b}</option>)}</Select></Field>
                <Field label="Sex class"><Select name="sex_class" defaultValue={row.sex_class}>{SEX_CLASSES.map((b) => <option key={b}>{b}</option>)}</Select></Field>
                <Field label="Entry date"><Input type="date" name="entry_date" defaultValue={row.entry_date} /></Field>
                <Field label="Entry weight (kg)"><Input type="number" step="0.1" name="entry_weight" defaultValue={row.entry_weight} /></Field>
                <Field label="Buy price (KSh/kg)"><Input type="number" step="0.01" name="entry_price_per_kg" defaultValue={row.entry_price_per_kg} /></Field>
                <Field label="Advance paid at entry (KSh)" hint="Tick below; blank = full entry value">
                  <Input type="number" name="advance_amount" defaultValue={row.advance_amount || ""} />
                </Field>
                <label className="col-span-2 flex items-center gap-2 text-sm">
                  <input type="checkbox" name="paid_at_entry" defaultChecked={row.paid_at_entry} className="h-4 w-4 accent-brand" /> Advance paid at entry
                </label>
                <Field label="Takaful policy / certificate no."><Input name="takaful_policy_no" defaultValue={row.takaful_policy_no ?? ""} /></Field>
                <Field label="Insured value (KSh)"><Input type="number" name="insured_value" defaultValue={row.insured_value ?? ""} /></Field>
                <Field label="Coverage status">
                  <Select name="coverage_status" defaultValue={row.coverage_status ?? ""}>
                    <option value="">Not insured</option><option>Active</option><option>Claim Filed</option><option>Settled</option>
                  </Select>
                </Field>
                <Field label="Notes" className="col-span-2"><Textarea name="notes" rows={2} defaultValue={row.notes ?? ""} /></Field>
              </div>
            </ActionForm>
          </section>

          <section>
            <h3 className="mb-3 text-sm font-semibold uppercase tracking-wide text-brand">Vet, vaccines & Takaful incidents</h3>
            <ActionForm action={addHealthLog} submitLabel="Add record" resetOnSuccess>
              <input type="hidden" name="animal_id" value={row.id} />
              <div className="grid grid-cols-2 gap-3">
                <Field label="Type"><Select name="log_type">{LOG_TYPES.map((t) => <option key={t}>{t}</option>)}</Select></Field>
                <Field label="Date"><Input type="date" name="event_date" defaultValue={nairobiToday()} /></Field>
                <Field label="Details" className="col-span-2"><Input name="description" placeholder="e.g. FMD vaccine, Albendazole drench" /></Field>
                <Field label="Vet name"><Input name="vet_name" /></Field>
                <Field label="Cost (KSh)"><Input type="number" name="cost" min={0} /></Field>
                <Field label="Cause (incidents / deaths)"><Input name="incident_cause" /></Field>
                <Field label="Takaful claim payout (KSh)"><Input type="number" name="claim_payout" min={0} /></Field>
              </div>
              <p className="text-xs text-slate-500">A “Mortality” record marks the animal as Died. A “Takaful Claim” with a payout marks the policy Settled.</p>
            </ActionForm>
            <ul className="mt-4 divide-y divide-slate-100 rounded-lg border border-slate-200 text-sm">
              {logs.map((h) => (
                <li key={h.id} className="flex items-start justify-between gap-2 p-3">
                  <div>
                    <div className="font-medium">{h.log_type} · {fmtDate(h.event_date)}</div>
                    <div className="text-slate-600">{[h.description, h.incident_cause].filter(Boolean).join(" – ")}</div>
                    <div className="text-xs text-slate-500">
                      {h.vet_name && `Vet: ${h.vet_name} · `}{Number(h.cost) > 0 && `Cost ${fmtKsh(h.cost)} · `}{Number(h.claim_payout) > 0 && `Claim paid ${fmtKsh(h.claim_payout)}`}
                    </div>
                  </div>
                  <form action={deleteHealthLog}>
                    <input type="hidden" name="id" value={h.id} />
                    <button className="text-xs text-red-600 hover:underline">Remove</button>
                  </form>
                </li>
              ))}
              {!logs.length && <li className="p-3 text-slate-500">No records yet.</li>}
            </ul>
          </section>

          <section>
            <h3 className="mb-3 text-sm font-semibold uppercase tracking-wide text-brand">Audit trail</h3>
            <ul className="space-y-2 text-xs">
              {audit.map((a) => (
                <li key={a.id} className="rounded-md bg-slate-50 p-2">
                  <div className="text-slate-500">{fmtDateTime(a.created_at)} · <b className="text-slate-700">{a.changed_by_name}</b></div>
                  <div>{describeChange(a.table_name, a.action, a.changes)}</div>
                </li>
              ))}
              {!audit.length && <li className="text-slate-500">No changes recorded.</li>}
            </ul>
          </section>
        </div>
      </aside>
    </div>
  );
}
