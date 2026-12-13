"use client";

import { useMemo, useState } from "react";
import { Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Select, Textarea } from "@/components/ui/form";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/table";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { CATEGORIES } from "@/lib/domain/types";
import type { HerdRow } from "@/lib/domain/compute";
import { useApp } from "../context";
import { Empty, Section, money } from "../bits";

export const MERGE_TAGS = ["{name}", "{tag}", "{weight}", "{gain}", "{est_payout}", "{pin}"] as const;

export const TEMPLATES: { name: string; body: string }[] = [
  { name: "Weight update", body: "Dear {name}, your animal {tag} now weighs {weight} kg ({gain} kg gained). Estimated payout: {est_payout}. Check anytime with your PIN {pin}. - ASALvest" },
  { name: "PIN reminder", body: "Dear {name}, your ASALvest member PIN is {pin}. Use it with your phone number to view {tag} online. - ASALvest" },
  { name: "Sale settled", body: "Dear {name}, {tag} has been sold. Your payout of {est_payout} has been sent by M-Pesa. Thank you for working with ASALvest." },
  { name: "Custom", body: "" },
];

export function mergeMessage(body: string, r: HerdRow) {
  const first = r.member?.full_name ?? "member";
  const vals: Record<string, string> = {
    "{name}": first,
    "{tag}": r.animal.tag,
    "{weight}": String(Math.round(r.weight.latest)),
    "{gain}": `${r.weight.gain >= 0 ? "+" : ""}${Math.round(r.weight.gain)}`,
    "{est_payout}": money(r.settlement?.netPayout ?? 0),
    "{pin}": r.member?.pin ?? "",
  };
  return body.replace(/\{(name|tag|weight|gain|est_payout|pin)\}/g, (m) => vals[m] ?? m);
}

export function CrmModule() {
  const { ds, rows, send, toast, mode } = useApp();
  const [status, setStatus] = useState("Active");
  const [stay, setStay] = useState("all");
  const [cat, setCat] = useState("all");
  const [tpl, setTpl] = useState(TEMPLATES[0].name);
  const [body, setBody] = useState(TEMPLATES[0].body);
  const [channel, setChannel] = useState<"sms" | "whatsapp">("sms");
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);

  const recipients = useMemo(() => rows.filter((r) =>
    (status === "all" || r.animal.status === status) &&
    (stay === "all" || String(r.animal.stay_days) === stay) &&
    (cat === "all" || r.member?.categories.includes(cat as never)),
  ), [rows, status, stay, cat]);

  async function go() {
    setBusy(true);
    const r = await send(recipients.map((x) => ({ member_id: x.animal.member_id, animal_id: x.animal.id, phone: x.member?.phone ?? "", body: mergeMessage(body, x), template: tpl, channel })));
    setBusy(false);
    setConfirm(false);
    if (!r.ok) toast(r.error, "error");
    else toast(r.simulated ? `${r.simulated} messages simulated (nothing sent from the sandbox) and logged.` : `${r.sent} sent, ${r.failed} failed.`, r.failed ? "error" : "ok");
  }

  const log = [...ds.message_logs].sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 50);
  const names = new Map(ds.members.map((m) => [m.id, m.full_name]));

  return (
    <div className="space-y-5">
      <Section title="Bulk SMS to members" description={<>One message per animal, so tags like {"{tag}"} and {"{est_payout}"} are filled in for each. {mode === "sandbox" ? "In the sandbox, messages are simulated and logged, not sent." : ""}</>}>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="Animal status">
            <Select value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Status filter">
              <option value="all">All</option><option>Active</option><option>Sold</option><option>Died</option>
            </Select>
          </Field>
          <Field label="Stay cycle">
            <Select value={stay} onChange={(e) => setStay(e.target.value)} aria-label="Stay filter"><option value="all">90 and 120 days</option><option value="90">90 days</option><option value="120">120 days</option></Select>
          </Field>
          <Field label="Member group">
            <Select value={cat} onChange={(e) => setCat(e.target.value)} aria-label="Group filter"><option value="all">Everyone</option>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</Select>
          </Field>
          <Field label="Channel">
            <Select value={channel} onChange={(e) => setChannel(e.target.value as "sms" | "whatsapp")}><option value="sms">SMS</option><option value="whatsapp">WhatsApp</option></Select>
          </Field>
          <Field label="Template">
            <Select value={tpl} onChange={(e) => { setTpl(e.target.value); const t = TEMPLATES.find((x) => x.name === e.target.value); if (t && t.body) setBody(t.body); }} aria-label="Template">
              {TEMPLATES.map((t) => <option key={t.name}>{t.name}</option>)}
            </Select>
          </Field>
          <Field label="Message" className="sm:col-span-2 lg:col-span-3" hint={`${body.length} characters · merge tags: ${MERGE_TAGS.join(" ")}`}>
            <Textarea rows={3} value={body} onChange={(e) => setBody(e.target.value)} aria-label="Message" />
            <div className="flex flex-wrap gap-1">
              {MERGE_TAGS.map((t) => <button key={t} type="button" className="rounded bg-slate-100 px-2 py-0.5 font-mono text-xs hover:bg-slate-200" onClick={() => setBody((b) => b + t)}>{t}</button>)}
            </div>
          </Field>
        </div>
      </Section>

      <Section title={`Preview (${recipients.length} recipient${recipients.length === 1 ? "" : "s"})`} actions={
        !confirm ? <Button disabled={!recipients.length || !body.trim()} onClick={() => setConfirm(true)}><Send className="h-4 w-4" /> Send {recipients.length}…</Button> : (
          <span className="flex items-center gap-2 rounded-md border border-amber-300 bg-amber-50 px-2 py-1 text-sm">
            Send {recipients.length} {channel === "sms" ? "SMS" : "WhatsApp"} message{recipients.length === 1 ? "" : "s"}?
            <Button size="sm" disabled={busy} onClick={go}>{busy ? "Sending…" : "Yes, send"}</Button>
            <Button size="sm" variant="ghost" onClick={() => setConfirm(false)}>Cancel</Button>
          </span>
        )
      }>
        {recipients.length === 0 ? <Empty>No animals match these filters.</Empty> : (
          <Table>
            <THead><TR><TH>Member</TH><TH>Phone</TH><TH>Tag</TH><TH>Status</TH><TH>Message</TH></TR></THead>
            <TBody>
              {recipients.map((r) => (
                <TR key={r.animal.id}>
                  <TD className="font-medium">{r.member?.full_name}</TD><TD>{r.member?.phone}</TD><TD>{r.animal.tag}</TD><TD><StatusBadge status={r.animal.status} /></TD>
                  <TD className="min-w-80 whitespace-normal text-slate-600">{mergeMessage(body, r)}</TD>
                </TR>
              ))}
            </TBody>
          </Table>
        )}
      </Section>

      <Section title="Message log" description="Most recent 50.">
        {log.length === 0 ? <Empty>No messages yet.</Empty> : (
          <Table>
            <THead><TR><TH>When</TH><TH>Member</TH><TH>To</TH><TH>Template</TH><TH>Status</TH><TH>Message</TH></TR></THead>
            <TBody>
              {log.map((m) => (
                <TR key={m.id}>
                  <TD className="text-xs">{m.created_at.slice(0, 16).replace("T", " ")}</TD><TD>{names.get(m.member_id) ?? "–"}</TD><TD>{m.recipient_phone}</TD><TD>{m.template}</TD>
                  <TD><Badge tone={m.status === "Sent" ? "green" : m.status === "Failed" ? "red" : "blue"}>{m.status}</Badge>{m.error && <span className="ml-1 text-xs text-red-700">{m.error}</span>}</TD>
                  <TD className="min-w-80 whitespace-normal text-slate-600">{m.body}</TD>
                </TR>
              ))}
            </TBody>
          </Table>
        )}
      </Section>
    </div>
  );
}
