"use client";

import { useState } from "react";
import { Check, Circle, LogOut, ShieldCheck, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/form";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { SimpleLineChart } from "@/components/charts";
import type { MemberViewModel } from "@/lib/domain/member-view";
import { cn } from "@/lib/utils";
import { money, kg, Stat } from "../bits";

export function MemberLogin({ onLogin, hint }: { onLogin: (phone: string, secret: string) => Promise<string | null>; hint?: React.ReactNode }) {
  const [phone, setPhone] = useState("");
  const [secret, setSecret] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  return (
    <div className="mx-auto max-w-md py-6">
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <h1 className="text-xl font-bold">Member login</h1>
        <p className="mt-1 text-sm text-slate-500">See your animals at the ASALvest feedlot. Read-only.</p>
        <form
          className="mt-5 space-y-4"
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            setErr(await onLogin(phone, secret));
            setBusy(false);
          }}
        >
          <Field label="Phone number (M-Pesa)"><Input required inputMode="tel" autoComplete="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="07xx xxx xxx" aria-label="Phone number" /></Field>
          <Field label="Ear tag number OR 4-digit SMS PIN"><Input required value={secret} onChange={(e) => setSecret(e.target.value)} placeholder="e.g. G-003 or 4821" aria-label="Ear tag or PIN" /></Field>
          {err && <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{err}</p>}
          <Button type="submit" className="w-full" disabled={busy}>{busy ? "Checking…" : "View my animals"}</Button>
        </form>
        {hint && <div className="mt-5 rounded-lg bg-sand/60 p-3 text-xs text-slate-700">{hint}</div>}
      </div>
    </div>
  );
}

const yes = <Check className="h-4 w-4 text-emerald-600" />;
const no = <X className="h-4 w-4 text-red-600" />;
const later = <Circle className="h-3.5 w-3.5 text-slate-300" />;

export function MemberView({ vm, onLogout }: { vm: MemberViewModel; onLogout: () => void }) {
  const totalPaid = vm.animals.filter((a) => a.payout?.kind === "settled").reduce((s, a) => s + (a.payout?.net_payout ?? 0), 0);
  const totalEst = vm.animals.filter((a) => a.payout?.kind === "estimated").reduce((s, a) => s + (a.payout?.net_payout ?? 0), 0);
  const today = vm.feed[0];
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Hello, {vm.member.full_name}</h1>
          <p className="text-sm text-slate-500">{vm.member.phone} · {vm.member.coop_name ?? vm.member.county}</p>
        </div>
        <Button variant="outline" size="sm" onClick={onLogout}><LogOut className="h-4 w-4" /> Log out</Button>
      </div>
      <div className="grid gap-3 sm:grid-cols-4">
        <Stat label="My animals" value={vm.animals.length} hint={`${vm.animals.filter((a) => a.status === "Active").length} in the feedlot`} />
        <Stat label="Fed today?" value={<span className="flex items-center gap-1">{today?.done == null ? "Not yet recorded" : today.done ? <>Yes {yes}</> : <>No {no}</>}</span>} hint={today?.notes ?? undefined} />
        <Stat label="Paid to me" value={money(totalPaid)} tone="good" />
        <Stat label="Estimated still to come" value={money(totalEst)} tone="brand" hint={`at ${money(vm.exitPricePerKg)}/kg`} />
      </div>
      <div className="rounded-xl border border-slate-200 bg-white p-4">
        <h2 className="mb-2 text-sm font-semibold">Feeding, last 7 days</h2>
        <div className="flex flex-wrap gap-2">
          {vm.feed.map((f) => (
            <div key={f.date} title={f.notes ?? undefined} className={cn("flex w-14 flex-col items-center rounded-md border py-1 text-xs", f.done == null ? "border-slate-200 text-slate-400" : f.done ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-red-200 bg-red-50 text-red-800")}>
              <span>{f.date.slice(8)}/{f.date.slice(5, 7)}</span>
              {f.done == null ? "–" : f.done ? yes : no}
            </div>
          ))}
        </div>
      </div>
      {vm.animals.map((a) => (
        <div key={a.tag} className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5">
          <div className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-1">
            <span className="text-lg font-bold">{a.tag}</span>
            <StatusBadge status={a.status} />
            <span className="text-sm text-slate-600">{a.breed} · {a.status === "Active" ? `day ${a.day} of ${a.stay_days}` : `${a.stay_days}-day stay`}</span>
            <Badge tone={a.takaful_status === "Active" ? "green" : "amber"}><ShieldCheck className="mr-1 h-3 w-3" />Takaful {a.takaful_status}</Badge>
          </div>
          <div className="grid gap-5 lg:grid-cols-3">
            <div className="lg:col-span-2">
              <div className="mb-1 flex justify-between text-sm"><span className="font-semibold">Weight</span><span>{kg(a.entry_weight)} → {kg(a.latest_weight)} <b className="text-emerald-700">({a.gain >= 0 ? "+" : ""}{kg(a.gain)})</b></span></div>
              <SimpleLineChart
                height={180}
                xKey="day"
                lines={[{ key: "weight", label: "Weight kg" }]}
                data={[{ day: "Entry", weight: a.entry_weight }, ...a.weights.filter((w) => w.weight != null).map((w) => ({ day: `Day ${w.day}`, weight: w.weight }))]}
              />
              <div className="mt-2 flex flex-wrap gap-1.5 text-xs">
                {a.weights.map((w) => (
                  <span key={w.day} className={cn("rounded px-1.5 py-0.5", w.weight != null ? "bg-emerald-50 text-emerald-800" : "bg-slate-100 text-slate-500")}>
                    D{w.day}: {w.weight != null ? `${w.weight} kg${w.verified ? " ✓" : ""}` : w.due ? "pending" : "later"}
                  </span>
                ))}
              </div>
            </div>
            <div className="space-y-3 text-sm">
              <div>
                <div className="mb-1 font-semibold">Vaccines</div>
                <ul className="space-y-1">{a.vaccines.map((v) => <li key={v.label} className="flex items-center gap-2">{v.done ? yes : v.due ? no : later}<span>{v.label}</span></li>)}</ul>
              </div>
              <div>
                <div className="mb-1 font-semibold">Dipping / spray</div>
                <div className="flex flex-wrap gap-3">{a.dips.map((d) => <span key={d.month} className="flex items-center gap-1">{d.done ? yes : d.due ? no : later} Month {d.month}</span>)}</div>
              </div>
            </div>
          </div>
          {a.payout && (
            <div className={cn("mt-4 rounded-lg p-3 text-sm", a.payout.kind === "settled" ? "bg-emerald-50" : "bg-brand-soft")}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold">{a.payout.kind === "settled" ? `Paid ${a.payout.sale_date}${a.payout.mpesa_ref ? ` · M-Pesa ${a.payout.mpesa_ref}` : ""}` : "Estimated payout at exit"}</span>
                <span className="text-lg font-bold text-brand">{money(a.payout.net_payout)}</span>
              </div>
              <div className="mt-1 text-xs text-slate-600">
                Sale {money(a.payout.sell_price)} − your animal's value {money(a.entry_value)} − feedlot costs {money(a.feedlot_cost)} = profit {money(a.payout.profit)}. You get 70%: {money(a.payout.member_share)}.
                Payout = value {money(a.entry_value)}{a.advance ? ` − advance ${money(a.advance)}` : ""} + your share.
              </div>
            </div>
          )}
          {a.status === "Died" && <p className="mt-3 text-sm text-slate-600">This animal died on {a.exit_date}. {a.takaful_status === "Active" ? "It was covered by Takaful; ASALvest will contact you about the claim." : ""}</p>}
        </div>
      ))}
    </div>
  );
}
