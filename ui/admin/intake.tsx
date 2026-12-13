"use client";

import { useMemo, useState } from "react";
import { CheckCircle2, UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/form";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/table";
import { StatusBadge } from "@/components/ui/badge";
import { BREEDS, CATEGORIES, type Breed, type Category } from "@/lib/domain/types";
import { estimatedExitWeight, maxAdvance, num, settingsOf, valuePerKg } from "@/lib/domain/compute";
import { useApp, useRun } from "../context";
import { Section, TogglePill, Tick, money, kg } from "../bits";

interface Row { tag: string; entry_weight: string; entry_value: string; takaful_status: "Active" | "Inactive"; advance_paid: boolean }
const blankRow = (): Row => ({ tag: "", entry_weight: "", entry_value: "", takaful_status: "Active", advance_paid: false });

export function IntakeModule() {
  const { ds, today, rows: herdRows } = useApp();
  const run = useRun();
  const s = settingsOf(ds);
  const [memberId, setMemberId] = useState("");
  const [owner, setOwner] = useState({ full_name: "", national_id: "", phone: "", town: "", county: "Garissa", coop_name: "" });
  const [cats, setCats] = useState<Category[]>([]);
  const [breed, setBreed] = useState<Breed>("Somali Boran");
  const [stay, setStay] = useState(90);
  const [entryDate, setEntryDate] = useState(today);
  const [rows, setRows] = useState<Row[]>([blankRow()]);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<{ name: string; phone: string; pin: string; tags: string[]; isNew: boolean } | null>(null);

  const setCount = (n: number) => {
    const c = Math.max(1, Math.min(20, Math.round(n) || 1));
    setRows((r) => (c > r.length ? [...r, ...Array.from({ length: c - r.length }, blankRow)] : r.slice(0, c)));
  };
  const setRow = (i: number, patch: Partial<Row>) => setRows((r) => r.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  const pickMember = (id: string) => {
    setMemberId(id);
    const m = ds.members.find((x) => x.id === id);
    if (m) {
      setOwner({ full_name: m.full_name, national_id: m.national_id ?? "", phone: m.phone, town: m.town ?? "", county: m.county, coop_name: m.coop_name ?? "" });
      setCats(m.categories);
    } else {
      setOwner({ full_name: "", national_id: "", phone: "", town: "", county: "Garissa", coop_name: "" });
      setCats([]);
    }
  };

  const nextTag = useMemo(() => {
    const nums = ds.animals.map((a) => /^G-(\d+)$/i.exec(a.tag)?.[1]).filter(Boolean).map(Number);
    return nums.length ? Math.max(...nums) + 1 : 1;
  }, [ds.animals]);

  const totals = rows.reduce(
    (t, r) => {
      const v = num(r.entry_value);
      return { weight: t.weight + num(r.entry_weight), value: t.value + v, advance: t.advance + (r.advance_paid ? maxAdvance(v, s.advance_cap_pct) : 0) };
    },
    { weight: 0, value: 0, advance: 0 },
  );

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const r = await run(
      {
        type: "registerBatch",
        input: {
          member_id: memberId || null, ...owner, categories: cats, breed, stay_days: stay, entry_date: entryDate,
          animals: rows.map((x) => ({ tag: x.tag, entry_weight: num(x.entry_weight), entry_value: num(x.entry_value), takaful_status: x.takaful_status, advance_paid: x.advance_paid })),
        },
      },
      { quiet: true },
    );
    setBusy(false);
    if (r.ok) {
      setDone({ name: owner.full_name, phone: owner.phone, pin: String(r.data?.pin ?? ""), tags: (r.data?.tags as string[]) ?? [], isNew: !!r.data?.isNew });
      setRows([blankRow()]);
      setMemberId("");
      pickMember("");
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }

  return (
    <div className="space-y-5">
      {done && (
        <div className="flex items-start gap-3 rounded-xl border border-emerald-300 bg-emerald-50 p-4 text-sm text-emerald-900">
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" />
          <div className="flex-1">
            <div className="font-semibold">Registered {done.tags.length} animal(s) for {done.name}: {done.tags.join(", ")}</div>
            <div className="mt-1">
              Member login for the read-only view: phone <b>{done.phone}</b> + SMS PIN <b className="font-mono text-base">{done.pin}</b>
              {done.isNew ? " (new member)" : " (existing member, same PIN)"} or phone + any ear tag.
            </div>
          </div>
          <Button size="sm" variant="ghost" onClick={() => setDone(null)}>Close</Button>
        </div>
      )}

      <form onSubmit={submit} className="space-y-5">
        <Section title="Owner information" description="Copy from the paper intake form the cooperative submitted.">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <Field label="Existing member?" hint="Pick one to add a new batch for them" className="lg:col-span-3 sm:col-span-2">
              <Select value={memberId} onChange={(e) => pickMember(e.target.value)} aria-label="Existing member">
                <option value="">New member</option>
                {ds.members.map((m) => <option key={m.id} value={m.id}>{m.full_name} ({m.phone})</option>)}
              </Select>
            </Field>
            <Field label="Owner name *"><Input required value={owner.full_name} onChange={(e) => setOwner({ ...owner, full_name: e.target.value })} /></Field>
            <Field label="National / Member ID"><Input value={owner.national_id} onChange={(e) => setOwner({ ...owner, national_id: e.target.value })} /></Field>
            <Field label="Phone (M-Pesa) *"><Input required inputMode="tel" placeholder="07xx xxx xxx" value={owner.phone} onChange={(e) => setOwner({ ...owner, phone: e.target.value })} /></Field>
            <Field label="Town"><Input value={owner.town} onChange={(e) => setOwner({ ...owner, town: e.target.value })} /></Field>
            <Field label="County"><Input value={owner.county} onChange={(e) => setOwner({ ...owner, county: e.target.value })} /></Field>
            <Field label="Cooperative membership name"><Input value={owner.coop_name} onChange={(e) => setOwner({ ...owner, coop_name: e.target.value })} /></Field>
            <Field label="Category (tick all that apply)" className="sm:col-span-2 lg:col-span-3">
              <div className="flex flex-wrap gap-4 pt-1">
                {CATEGORIES.map((c) => (
                  <Tick key={c} label={c} checked={cats.includes(c)} onChange={(v) => setCats(v ? [...cats, c] : cats.filter((x) => x !== c))} />
                ))}
              </div>
            </Field>
          </div>
        </Section>

        <Section title="Batch details" description="One batch = one breed and one feedlot stay. Use a second batch for a different breed.">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Field label="# of animals member is bringing">
              <Input type="number" min={1} max={20} value={rows.length} onChange={(e) => setCount(Number(e.target.value))} aria-label="Number of animals" />
            </Field>
            <Field label="Breed (whole batch)">
              <Select value={breed} onChange={(e) => setBreed(e.target.value as Breed)} aria-label="Breed">
                {BREEDS.map((b) => <option key={b}>{b}</option>)}
              </Select>
            </Field>
            <Field label="Feedlot stay (whole batch)">
              <div className="pt-1.5">
                <TogglePill value={String(stay)} options={[{ value: "90", label: "90 days" }, { value: "120", label: "120 days" }]} onChange={(v) => setStay(Number(v))} />
              </div>
            </Field>
            <Field label="Entry date"><Input type="date" max={today} value={entryDate} onChange={(e) => setEntryDate(e.target.value)} /></Field>
          </div>
        </Section>

        <Section
          title={`Animals in this batch (${rows.length})`}
          description={`Advance can be up to ${Math.round(s.advance_cap_pct * 100)}% of the entry value. Estimated exit weight assumes ${s.adg_assumption} kg/day for ${stay} days.`}
          actions={<Button type="button" size="sm" variant="outline" onClick={() => setRows((r) => r.map((x, i) => ({ ...x, tag: x.tag || `G-${String(nextTag + i).padStart(3, "0")}` })))}>Fill tag numbers</Button>}
        >
          <Table>
            <THead>
              <TR><TH>#</TH><TH>Tag #</TH><TH>Entry weight kg</TH><TH>Entry price value KSh</TH><TH>Value / kg</TH><TH>Est. exit weight</TH><TH>Takaful</TH><TH>Advance?</TH><TH>Advance KSh</TH></TR>
            </THead>
            <TBody>
              {rows.map((r, i) => {
                const w = num(r.entry_weight);
                const v = num(r.entry_value);
                return (
                  <TR key={i}>
                    <TD className="text-slate-500">{i + 1}</TD>
                    <TD><Input className="h-9 w-24" required value={r.tag} onChange={(e) => setRow(i, { tag: e.target.value })} aria-label={`Tag ${i + 1}`} placeholder={`G-${String(nextTag + i).padStart(3, "0")}`} /></TD>
                    <TD><Input className="h-9 w-24" required type="number" min={0.5} step="any" value={r.entry_weight} onChange={(e) => setRow(i, { entry_weight: e.target.value })} aria-label={`Entry weight ${i + 1}`} /></TD>
                    <TD><Input className="h-9 w-32" required type="number" min={1} step="any" value={r.entry_value} onChange={(e) => setRow(i, { entry_value: e.target.value })} aria-label={`Entry value ${i + 1}`} /></TD>
                    <TD className="tabular-nums">{w > 0 && v > 0 ? money(valuePerKg(v, w)) : "–"}</TD>
                    <TD className="tabular-nums">{w > 0 ? kg(estimatedExitWeight(w, stay, s.adg_assumption)) : "–"}</TD>
                    <TD><TogglePill value={r.takaful_status} options={[{ value: "Active", label: "Active" }, { value: "Inactive", label: "Inactive" }]} onChange={(t) => setRow(i, { takaful_status: t })} /></TD>
                    <TD><TogglePill value={r.advance_paid ? "y" : "n"} options={[{ value: "y", label: "Yes" }, { value: "n", label: "No" }]} onChange={(t) => setRow(i, { advance_paid: t === "y" })} /></TD>
                    <TD className="tabular-nums">{r.advance_paid && v > 0 ? money(maxAdvance(v, s.advance_cap_pct)) : "–"}</TD>
                  </TR>
                );
              })}
              <TR className="bg-slate-50 font-medium">
                <TD colSpan={2}>Batch total</TD>
                <TD className="tabular-nums">{kg(totals.weight)}</TD>
                <TD className="tabular-nums">{money(totals.value)}</TD>
                <TD className="tabular-nums">{totals.weight > 0 ? money(totals.value / totals.weight) : "–"}</TD>
                <TD colSpan={3} />
                <TD className="tabular-nums">{money(totals.advance)}</TD>
              </TR>
            </TBody>
          </Table>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-slate-500">A 4-digit SMS PIN is created automatically for new members.</p>
            <Button type="submit" disabled={busy}><UserPlus className="h-4 w-4" /> {busy ? "Saving…" : `Register ${rows.length} animal${rows.length > 1 ? "s" : ""}`}</Button>
          </div>
        </Section>
      </form>

      <Section title="Members & animals registered" description="Everyone currently in the system.">
        {ds.members.length === 0 ? (
          <p className="text-sm text-slate-500">No members yet.</p>
        ) : (
          <Table>
            <THead><TR><TH>Member</TH><TH>Phone</TH><TH>PIN</TH><TH>Co-op</TH><TH>Category</TH><TH>Animals</TH></TR></THead>
            <TBody>
              {ds.members.map((m) => {
                const mine = herdRows.filter((r) => r.animal.member_id === m.id);
                return (
                  <TR key={m.id}>
                    <TD className="font-medium">{m.full_name}</TD>
                    <TD>{m.phone}</TD>
                    <TD className="font-mono">{m.pin}</TD>
                    <TD>{m.coop_name ?? "–"}</TD>
                    <TD className="whitespace-normal">{m.categories.join(", ") || "–"}</TD>
                    <TD className="whitespace-normal">
                      <div className="flex flex-wrap gap-1.5">
                        {mine.map((r) => <span key={r.animal.id} className="inline-flex items-center gap-1 text-xs">{r.animal.tag} <StatusBadge status={r.animal.status} /></span>)}
                      </div>
                    </TD>
                  </TR>
                );
              })}
            </TBody>
          </Table>
        )}
      </Section>
    </div>
  );
}
