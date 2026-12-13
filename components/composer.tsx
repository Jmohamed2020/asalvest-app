"use client";

import { useMemo, useState, useTransition } from "react";
import { Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, Select, Textarea } from "@/components/ui/form";
import { StatusBadge, Badge } from "@/components/ui/badge";
import { renderMessage, TEMPLATES, type MergeVars, type TemplateKey } from "@/lib/templates";
import { cn } from "@/lib/utils";

export interface BulkInput { animalIds: string[]; template: TemplateKey; channel: "sms" | "whatsapp"; customText: string; cycleId: string }
export interface BulkResult { ok: boolean; message: string; counts?: { Sent: number; Failed: number; Simulated: number } }

export interface Recipient {
  animalId: string;
  coopId: string;
  coop: string;
  status: string;
  phone: string;
  vars: MergeVars;
}

export function Composer({ recipients, coops, cycleId, mode, sendBulk }: { recipients: Recipient[]; coops: { id: string; name: string }[]; cycleId: string; mode: "mock" | "live"; sendBulk: (input: BulkInput) => Promise<BulkResult> }) {
  const [coop, setCoop] = useState("");
  const [status, setStatus] = useState("");
  const [template, setTemplate] = useState<TemplateKey>("progress");
  const [channel, setChannel] = useState<"sms" | "whatsapp">("sms");
  const [custom, setCustom] = useState("Salaam {name}! ");
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [result, setResult] = useState<{ ok: boolean; message: string } | null>(null);
  const [pending, start] = useTransition();

  const list = useMemo(
    () => recipients.filter((r) => (!coop || r.coopId === coop) && (!status || r.status === status)),
    [recipients, coop, status],
  );
  const allPicked = list.length > 0 && list.every((r) => picked.has(r.animalId));
  const chosen = list.filter((r) => picked.has(r.animalId));
  const saleMissing = template === "sale" ? chosen.filter((r) => r.vars.sale_price == null).length : 0;

  return (
    <div className="flex flex-col gap-5">
      <Card>
        <CardHeader>
          <CardTitle>1. Choose who and what</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="Cooperative">
            <Select value={coop} onChange={(e) => setCoop(e.target.value)}>
              <option value="">All cooperatives</option>
              {coops.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </Select>
          </Field>
          <Field label="Animal status">
            <Select value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="">Active + Sold</option>
              <option>Active</option>
              <option>Sold</option>
            </Select>
          </Field>
          <Field label="Message template">
            <Select value={template} onChange={(e) => {
              const t = e.target.value as TemplateKey;
              setTemplate(t);
              if (t === "sale") setStatus("Sold");
              if (t === "welcome" || t === "progress") setStatus("Active");
            }}>
              {(Object.keys(TEMPLATES) as TemplateKey[]).map((k) => <option key={k} value={k}>{TEMPLATES[k].label}</option>)}
            </Select>
          </Field>
          <Field label="Send by">
            <Select value={channel} onChange={(e) => setChannel(e.target.value as "sms" | "whatsapp")}>
              <option value="sms">SMS (Africa&apos;s Talking)</option>
              <option value="whatsapp">WhatsApp</option>
            </Select>
          </Field>
          {template === "custom" && (
            <Field label="Your announcement" hint="Use {name} and {tag} to personalise." className="sm:col-span-2 lg:col-span-4">
              <Textarea value={custom} onChange={(e) => setCustom(e.target.value)} rows={3} />
            </Field>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex-row items-center justify-between">
          <CardTitle>2. Preview and select ({chosen.length} of {list.length} selected)</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="w-full overflow-x-auto rounded-lg border border-slate-200">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-3 py-2">
                    <input type="checkbox" className="h-4 w-4 accent-brand" checked={allPicked} aria-label="Select all"
                      onChange={(e) => {
                        const next = new Set(picked);
                        list.forEach((r) => (e.target.checked ? next.add(r.animalId) : next.delete(r.animalId)));
                        setPicked(next);
                      }} />
                  </th>
                  <th className="px-3 py-2">Member</th><th className="px-3 py-2">Tag</th><th className="px-3 py-2">Message preview</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {list.map((r) => {
                  const body = renderMessage(template, r.vars, custom);
                  return (
                    <tr key={r.animalId} className={cn("align-top", picked.has(r.animalId) && "bg-brand-soft/50")}>
                      <td className="px-3 py-2">
                        <input type="checkbox" className="h-4 w-4 accent-brand" checked={picked.has(r.animalId)} aria-label={`Select ${r.vars.tag}`}
                          onChange={(e) => {
                            const next = new Set(picked);
                            if (e.target.checked) next.add(r.animalId); else next.delete(r.animalId);
                            setPicked(next);
                          }} />
                      </td>
                      <td className="whitespace-nowrap px-3 py-2">{r.vars.name}<div className="text-xs text-slate-500">{r.phone} · {r.coop}</div></td>
                      <td className="whitespace-nowrap px-3 py-2">{r.vars.tag} <StatusBadge status={r.status} /></td>
                      <td className="min-w-80 px-3 py-2 text-slate-700">
                        {body}
                        <div className="mt-1 text-xs text-slate-400">{body.length} characters{channel === "sms" && body.length > 160 ? ` · ${Math.ceil(body.length / 153)} SMS parts` : ""}</div>
                      </td>
                    </tr>
                  );
                })}
                {list.length === 0 && <tr><td colSpan={4} className="py-6 text-center text-slate-500">No members match.</td></tr>}
              </tbody>
            </table>
          </div>
          {saleMissing > 0 && <p className="mt-2 text-sm text-amber-700">{saleMissing} selected animal(s) have no sale recorded yet, so the sale amounts will show as “-”.</p>}
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <Button size="lg" disabled={pending || chosen.length === 0}
              onClick={() => start(async () => {
                setResult(null);
                const res = await sendBulk({ animalIds: chosen.map((c) => c.animalId), template, channel, customText: custom, cycleId });
                setResult(res);
                if (res.ok) setPicked(new Set());
              })}>
              <Send className="h-4 w-4" /> {pending ? "Sending…" : `Send Bulk ${channel === "sms" ? "SMS" : "WhatsApp"} (${chosen.length})`}
            </Button>
            {mode === "mock" && <Badge tone="amber">Preview mode: messages are logged as “Simulated”, nothing is sent</Badge>}
            {result && <span className={cn("text-sm", result.ok ? "text-emerald-700" : "text-red-700")}>{result.message}</span>}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
