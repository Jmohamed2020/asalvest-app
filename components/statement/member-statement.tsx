import { PrintButton } from "@/components/export-buttons";
import { SimpleLineChart } from "@/components/charts";
import { StatusBadge, Badge } from "@/components/ui/badge";
import { WEIGH_DAYS, addDays } from "@/lib/calc";
import type { LoadedStatement } from "@/lib/data/statement";
import { fmtDate, fmtKsh, fmtNum, fmtPct, cn } from "@/lib/utils";

function Row({ k, v, strong, neg }: { k: string; v: React.ReactNode; strong?: boolean; neg?: boolean }) {
  return (
    <div className={cn("flex justify-between gap-4 py-1.5", strong && "border-t-2 border-slate-800 font-bold")}>
      <span>{k}</span>
      <span className={cn("tabular-nums", neg && "text-red-700")}>{v}</span>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="avoid-break mt-5">
      <h3 className="mb-2 border-b border-slate-300 pb-1 text-xs font-bold uppercase tracking-wider text-brand">{title}</h3>
      {children}
    </section>
  );
}

/** Receipt-style statement for one member's animal. Prints cleanly on A4. */
export function MemberStatement({ s }: { s: LoadedStatement }) {
  const a = s.animal;
  const vet = s.health.filter((h) => !["Incident", "Mortality", "Takaful Claim"].includes(h.log_type));
  const incidents = s.health.filter((h) => ["Incident", "Mortality", "Takaful Claim"].includes(h.log_type));
  const curve = [
    { day: "Entry", weight: Number(a.entry_weight), target: Number(a.entry_weight) },
    ...WEIGH_DAYS.map((d) => ({
      day: `Day ${d}`,
      weight: s.weights.find((w) => w.day_number === d)?.weight_kg ?? null,
      target: Math.round(Number(a.entry_weight) + Number(s.cycle.target_adg) * d),
    })),
  ];
  const w = s.waterfall;
  const exitTarget = addDays(a.entry_date, s.cycle.length_days);

  return (
    <div className="mx-auto max-w-3xl">
      <div className="no-print mb-4 flex justify-end"><PrintButton label="Print / Download statement" /></div>
      <article className="rounded-xl border border-slate-200 bg-white p-6 text-sm shadow-sm print:border-0 print:p-0 print:shadow-none">
        <header className="flex items-start justify-between gap-4 border-b-4 border-brand pb-4">
          <div>
            <div className="text-2xl font-bold text-brand">ASALvest</div>
            <div className="text-xs text-slate-500">Climate-smart livestock fattening · Garissa County, Kenya · asalvest.co.ke</div>
          </div>
          <div className="text-right">
            <div className="text-lg font-bold">Member Statement</div>
            <div className="text-xs text-slate-500">{s.cycle.name} · Printed {fmtDate(new Date().toISOString().slice(0, 10))}</div>
          </div>
        </header>

        <div className="mt-4 grid gap-4 sm:grid-cols-[1fr_1fr_auto] print:grid-cols-[1fr_1fr_auto]">
          <div>
            <h3 className="text-xs font-bold uppercase text-slate-500">Member</h3>
            <div className="text-base font-semibold">{s.member.full_name}</div>
            <div>M-Pesa: {s.member.phone}</div>
            {s.member.national_id && <div>ID: {s.member.national_id}</div>}
            <div>{s.cooperative.name}, {s.cooperative.county}</div>
          </div>
          <div>
            <h3 className="text-xs font-bold uppercase text-slate-500">Animal</h3>
            <div className="text-base font-semibold">Tag {a.tag_id} <StatusBadge status={a.status} /></div>
            <div>{a.breed} · {a.sex_class}</div>
            <div>Entered {fmtDate(a.entry_date)}</div>
            <div>Target exit {fmtDate(exitTarget)}</div>
          </div>
          {s.photoUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={s.photoUrl} alt={`Animal ${a.tag_id}`} className="h-28 w-28 rounded-lg object-cover" />
          )}
        </div>

        <Section title="Entry weight & valuation">
          <Row k="Entry weight" v={`${fmtNum(a.entry_weight)} kg`} />
          <Row k="Buy price" v={`${fmtKsh(a.entry_price_per_kg)} per kg`} />
          <Row k="Entry value" v={fmtKsh(a.entry_value)} strong />
          <Row k="Advance paid at entry" v={s.advance > 0 ? fmtKsh(s.advance) : "None"} />
        </Section>

        <Section title="Weight progress (every 2 weeks)">
          <div className="grid gap-4 sm:grid-cols-[1fr_200px] print:grid-cols-[1fr_200px]">
            <SimpleLineChart
              data={curve}
              xKey="day"
              height={200}
              lines={[{ key: "weight", label: "Weight (kg)" }, { key: "target", label: "Target (kg)", color: "#c98a2b", dashed: true }]}
            />
            <div>
              <Row k="Latest weight" v={`${fmtNum(s.perf.latestWeight)} kg`} />
              <Row k="Total gain" v={`${s.perf.totalGain >= 0 ? "+" : ""}${fmtNum(s.perf.totalGain)} kg`} />
              <Row k="Daily gain" v={s.perf.adg != null ? `${fmtNum(s.perf.adg, 2)} kg/day` : "–"} />
              <Row k="Target daily gain" v={`${fmtNum(s.cycle.target_adg, 2)} kg/day`} />
              {a.status === "Active" && <Row k="Projected value" v={fmtKsh(s.perf.projectedSale)} />}
            </div>
          </div>
        </Section>

        <Section title="Veterinary & vaccine history">
          {vet.length === 0 ? <p className="text-slate-500">No treatments recorded.</p> : (
            <table className="w-full text-left text-xs">
              <thead className="text-slate-500"><tr><th className="py-1">Date</th><th>Type</th><th>Details</th><th>Vet</th></tr></thead>
              <tbody>
                {vet.map((h) => (
                  <tr key={h.id} className="border-t border-slate-100">
                    <td className="py-1">{fmtDate(h.event_date)}</td><td>{h.log_type}</td><td>{h.description}</td><td>{h.vet_name}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Section>

        <Section title="Takaful insurance">
          <Row k="Policy / certificate" v={a.takaful_policy_no ?? "Not recorded"} />
          <Row k="Insured value" v={fmtKsh(a.insured_value)} />
          <Row k="Coverage status" v={a.coverage_status ? <Badge tone={a.coverage_status === "Active" ? "green" : "amber"}>{a.coverage_status}</Badge> : "–"} />
          {incidents.map((h) => (
            <Row key={h.id} k={`${fmtDate(h.event_date)} · ${h.log_type}: ${h.incident_cause ?? h.description ?? ""}`} v={h.claim_payout > 0 ? `Claim paid ${fmtKsh(h.claim_payout)}` : ""} />
          ))}
        </Section>

        <Section title="Operating costs charged to this animal">
          <p className="mb-1 text-xs text-slate-500">
            This animal&apos;s fair share of the cycle&apos;s costs ({s.allocation.method === "animal_days" ? "by days on feed" : "shared equally between animals"}
            {s.allocation.share_of_cycle_costs > 0 ? `, ${fmtPct(s.allocation.share_of_cycle_costs)} of the total` : ""}).
          </p>
          {s.costLines.map((c) => <Row key={c.category} k={c.category} v={fmtKsh(c.amount)} />)}
          <Row k="Total costs charged" v={fmtKsh(s.allocatedCosts)} strong />
        </Section>

        <Section title="Sale & profit share">
          {!w ? (
            <p className="text-slate-500">Not sold yet. The profit share will appear here after sale.</p>
          ) : (
            <>
              <Row k={`Sale price${s.payout?.sale_date ? ` (${fmtDate(s.payout.sale_date)})` : ""}${s.payout?.final_sale_weight ? ` at ${fmtNum(s.payout.final_sale_weight)} kg` : ""}`} v={fmtKsh(w.salePrice)} />
              <Row k="Less: entry value (your animal)" v={`− ${fmtKsh(w.entryValue)}`} />
              <Row k="Less: operating costs" v={`− ${fmtKsh(w.allocatedCosts)}`} />
              <Row k="Profit" v={fmtKsh(w.grossProfit)} strong neg={w.grossProfit < 0} />
              {w.grossProfit > 0 ? (
                <>
                  <Row k={`Your share (${fmtPct(s.cycle.member_share_pct, 0)})`} v={fmtKsh(w.memberShare)} />
                  <Row k={`ASALvest share (${fmtPct(s.cycle.asalvest_share_pct, 0)})`} v={fmtKsh(w.asalvestShare)} />
                </>
              ) : (
                <p className="py-1 text-xs text-slate-600">No profit this time. ASALvest takes no share and you still receive your animal&apos;s entry value.</p>
              )}
              <div className="mt-3 rounded-lg bg-brand-soft p-3">
                <Row k="Entry value returned" v={fmtKsh(w.entryValue)} />
                {w.advance > 0 && <Row k="Less: advance already paid at entry" v={`− ${fmtKsh(w.advance)}`} />}
                <Row k="Plus: your profit share" v={fmtKsh(w.memberShare)} />
                <Row k="TOTAL PAYOUT TO YOU" v={fmtKsh(w.totalPayout)} strong />
                <div className="mt-1 flex justify-between text-xs">
                  <span>M-Pesa reference: <b>{s.payout?.mpesa_ref ?? "–"}</b></span>
                  <span>{s.payout?.is_paid ? `Paid${s.payout.paid_on ? ` on ${fmtDate(s.payout.paid_on)}` : ""}` : "Payment pending"}</span>
                </div>
              </div>
            </>
          )}
        </Section>

        <footer className="mt-6 border-t border-slate-200 pt-3 text-center text-xs text-slate-500">
          Your animal, your wealth – ASALvest. Questions? Contact your cooperative or ASALvest.
        </footer>
      </article>
    </div>
  );
}
