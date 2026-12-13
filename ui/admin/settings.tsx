"use client";

import { KeyRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/form";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/table";
import { settingsOf } from "@/lib/domain/compute";
import { useApp, useRun } from "../context";
import { Section } from "../bits";
import { CommitNumber } from "./ecosystem";

export function SettingsModule() {
  const { ds } = useApp();
  const run = useRun();
  const s = settingsOf(ds);
  return (
    <div className="space-y-5">
      <Section title="Settings" description="These numbers drive every estimate and settlement.">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="Exit price (KSh per kg)"><CommitNumber ariaLabel="Settings exit price" className="w-32" value={s.exit_price_per_kg} onCommit={(v) => v && run({ type: "updateSettings", patch: { exit_price_per_kg: v } })} /></Field>
          <Field label="Daily gain assumption (kg/day)"><CommitNumber ariaLabel="Settings daily gain" step="0.05" className="w-32" value={s.adg_assumption} onCommit={(v) => v != null && run({ type: "updateSettings", patch: { adg_assumption: v } })} /></Field>
          <Field label="Member share of profit (%)" hint="ASALvest gets the rest"><CommitNumber ariaLabel="Member share" className="w-32" value={Math.round(s.member_share_pct * 100)} onCommit={(v) => v != null && run({ type: "updateSettings", patch: { member_share_pct: v / 100 } })} /></Field>
          <Field label="Advance cap (% of entry value)"><CommitNumber ariaLabel="Advance cap" className="w-32" value={Math.round(s.advance_cap_pct * 100)} onCommit={(v) => v != null && run({ type: "updateSettings", patch: { advance_cap_pct: v / 100 } })} /></Field>
        </div>
      </Section>
      <Section title="Vaccine schedule" description="Day after entry when each vaccine is due. Shows as a tick box on every animal.">
        <Table>
          <THead><TR><TH>Vaccine / treatment</TH><TH>Due on day</TH></TR></THead>
          <TBody>
            {s.vaccine_schedule.map((v, i) => (
              <TR key={v.key}>
                <TD>{v.label}</TD>
                <TD><CommitNumber ariaLabel={`Day for ${v.label}`} value={v.day} onCommit={(d) => run({ type: "updateSettings", patch: { vaccine_schedule: s.vaccine_schedule.map((x, j) => (j === i ? { ...x, day: d ?? 0 } : x)) } })} /></TD>
              </TR>
            ))}
          </TBody>
        </Table>
      </Section>
      <Section title="Member PINs" description="Members log in to the read-only view with their phone + PIN (or phone + ear tag).">
        <Table>
          <THead><TR><TH>Member</TH><TH>Phone</TH><TH>PIN</TH><TH /></TR></THead>
          <TBody>
            {ds.members.map((m) => (
              <TR key={m.id}>
                <TD className="font-medium">{m.full_name}</TD><TD>{m.phone}</TD><TD className="font-mono">{m.pin}</TD>
                <TD><Button size="sm" variant="outline" onClick={() => run({ type: "newPin", member_id: m.id })}><KeyRound className="h-4 w-4" /> New PIN</Button></TD>
              </TR>
            ))}
          </TBody>
        </Table>
      </Section>
    </div>
  );
}
