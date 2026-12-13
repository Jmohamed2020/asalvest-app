"use client";

import { useState } from "react";
import { ActionForm } from "@/components/action-form";
import { Field, Input, Select, Textarea } from "@/components/ui/form";
import type { ActionResult } from "@/components/action-form";
import { fmtKsh } from "@/lib/utils";

import { BREEDS, SEX_CLASSES } from "@/lib/constants";

interface MemberOpt { id: string; full_name: string; phone: string; cooperative_id: string; national_id: string | null }

export function IntakeForm({
  members, coopName, cooperatives, cycles, defaultPrice, today, registerAnimal,
}: {
  registerAnimal: (prev: ActionResult, fd: FormData) => Promise<ActionResult>;
  members: MemberOpt[];
  coopName?: string;
  cooperatives?: { id: string; name: string }[];
  cycles?: { id: string; name: string; is_current: boolean; entry_price_per_kg?: number }[];
  defaultPrice: number;
  today: string;
}) {
  const [coopId, setCoopId] = useState(cooperatives?.[0]?.id ?? "");
  const [memberId, setMemberId] = useState("new");
  const [weight, setWeight] = useState("");
  const [price, setPrice] = useState(String(defaultPrice));
  const [paid, setPaid] = useState(false);
  const visibleMembers = cooperatives ? members.filter((m) => m.cooperative_id === coopId) : members;
  const total = (parseFloat(weight) || 0) * (parseFloat(price) || 0);

  return (
    <ActionForm action={registerAnimal} submitLabel="Register animal" resetOnSuccess submitClassName="h-12 px-8 text-base">
      <section className="flex flex-col gap-4">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-brand">1. Member (owner)</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          {cooperatives ? (
            <Field label="Cooperative">
              <Select name="cooperative_id" value={coopId} onChange={(e) => { setCoopId(e.target.value); setMemberId("new"); }}>
                {cooperatives.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </Select>
            </Field>
          ) : (
            <Field label="Cooperative"><Input value={coopName} disabled /></Field>
          )}
          <Field label="Member">
            <Select name="member_id" value={memberId} onChange={(e) => setMemberId(e.target.value)}>
              <option value="new">+ Register a new member</option>
              {visibleMembers.map((m) => (
                <option key={m.id} value={m.id}>{m.full_name} – {m.phone}</option>
              ))}
            </Select>
          </Field>
        </div>
        {memberId === "new" && (
          <div className="grid gap-4 rounded-lg border border-dashed border-slate-300 p-4 sm:grid-cols-2 lg:grid-cols-3">
            <Field label="Full name"><Input name="full_name" required /></Field>
            <Field label="Phone number (M-Pesa)"><Input name="phone" type="tel" placeholder="07XX XXX XXX" required /></Field>
            <Field label="National ID / Member ID"><Input name="national_id" /></Field>
            <Field label="Gender">
              <Select name="gender" required defaultValue="">
                <option value="" disabled>Choose…</option>
                <option>Male</option>
                <option>Female</option>
              </Select>
            </Field>
            <label className="flex items-center gap-2 self-end pb-2 text-sm">
              <input type="checkbox" name="is_youth" className="h-4 w-4 accent-brand" /> Youth (under 35)
            </label>
          </div>
        )}
      </section>

      <section className="flex flex-col gap-4">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-brand">2. Animal entering the feedlot</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Field label="Ear tag ID" hint="Must be unique, e.g. G-011"><Input name="tag_id" required placeholder="G-011" className="uppercase" /></Field>
          <Field label="Species / breed">
            <Select name="breed" defaultValue="Somali Boran">{BREEDS.map((b) => <option key={b}>{b}</option>)}</Select>
          </Field>
          <Field label="Sex class">
            <Select name="sex_class" defaultValue="Bull">{SEX_CLASSES.map((b) => <option key={b}>{b}</option>)}</Select>
          </Field>
          {cycles && (
            <Field label="Cycle">
              <Select name="cycle_id" defaultValue={cycles.find((c) => c.is_current)?.id}>
                {cycles.map((c) => <option key={c.id} value={c.id}>{c.name}{c.is_current ? " (current)" : ""}</option>)}
              </Select>
            </Field>
          )}
          <Field label="Entry date"><Input name="entry_date" type="date" defaultValue={today} required /></Field>
          <Field label="Entry weight (kg)"><Input name="entry_weight" type="number" step="0.1" min={1} required value={weight} onChange={(e) => setWeight(e.target.value)} /></Field>
          <Field label="Buy price (KSh per kg)"><Input name="entry_price_per_kg" type="number" step="0.01" min={0} required value={price} onChange={(e) => setPrice(e.target.value)} /></Field>
          <div className="flex flex-col justify-end rounded-lg bg-brand-soft p-3">
            <div className="text-xs font-medium uppercase text-brand">Total entry value</div>
            <div className="text-2xl font-bold text-brand-dark">{fmtKsh(total)}</div>
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="paid_at_entry" checked={paid} onChange={(e) => setPaid(e.target.checked)} className="h-4 w-4 accent-brand" />
            Advance paid to the member at entry
          </label>
          {paid && (
            <Field label="Amount paid at entry (KSh)" hint="Leave blank if the full entry value was paid.">
              <Input name="advance_amount" type="number" min={0} step="1" />
            </Field>
          )}
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Intake photo (optional)"><Input name="photo" type="file" accept="image/*" capture="environment" className="h-auto py-1.5" /></Field>
          <Field label="Notes"><Textarea name="notes" rows={2} /></Field>
        </div>
      </section>
    </ActionForm>
  );
}
