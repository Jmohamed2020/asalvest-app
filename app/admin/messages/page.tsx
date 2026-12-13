import { PageHeader } from "@/components/shell/portal-shell";
import { CycleSelect } from "@/components/cycle-select";
import { ExportCsvButton } from "@/components/export-buttons";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { createClient } from "@/lib/supabase/server";
import { loadCooperatives, loadHerd, loadCycles, pickCycle } from "@/lib/data/herd";
import { channelConfigured, messagingMode } from "@/lib/messaging";
import { TEMPLATES, type TemplateKey } from "@/lib/templates";
import { fmtDateTime } from "@/lib/utils";
import { Composer } from "./composer";
import { mergeVarsFor } from "./merge";

export default async function MessagesPage({ searchParams }: { searchParams: Promise<{ cycle?: string }> }) {
  const supabase = await createClient();
  const sp = await searchParams;
  const cycles = await loadCycles(supabase);
  const cycleId = pickCycle(cycles, sp.cycle);
  const [{ rows }, coops] = await Promise.all([loadHerd(supabase, cycleId), loadCooperatives(supabase)]);
  let hq = supabase
    .from("message_logs")
    .select("id, created_at, channel, template, recipient_phone, body, status, error, provider, member:members(full_name), animal:animals(tag_id)")
    .order("created_at", { ascending: false })
    .limit(200);
  if (cycleId !== "all") hq = hq.eq("cycle_id", cycleId);
  const { data: history } = await hq;
  const mode = messagingMode();

  return (
    <>
      <PageHeader
        title="Bulk SMS & WhatsApp"
        description="Pick members, check each personalised message, then send. Every message is saved in the history below."
        actions={<CycleSelect cycles={cycles} value={cycleId} />}
      />
      <div className="mb-4 flex flex-wrap gap-2 text-xs">
        <Badge tone={mode === "live" ? "green" : "amber"}>Mode: {mode === "live" ? "LIVE – messages are really sent" : "Preview (mock)"}</Badge>
        <Badge tone={channelConfigured("sms") ? "green" : "default"}>SMS keys {channelConfigured("sms") ? "set" : "not set"}</Badge>
        <Badge tone={channelConfigured("whatsapp") ? "green" : "default"}>WhatsApp keys {channelConfigured("whatsapp") ? "set" : "not set"}</Badge>
      </div>
      <Composer
        cycleId={cycleId}
        mode={mode}
        coops={coops}
        recipients={rows
          .filter((r) => r.status !== "Died")
          .map((r) => ({ animalId: r.id, coopId: r.cooperative_id, coop: r.cooperative?.name ?? "", status: r.status, phone: r.member?.phone ?? "", vars: mergeVarsFor(r) }))}
      />
      <Card className="mt-5">
        <CardHeader className="flex-row items-center justify-between">
          <CardTitle>Communication history</CardTitle>
          <ExportCsvButton
            filename="message-history"
            rows={(history ?? []).map((h) => ({
              Date: h.created_at, Member: (h.member as unknown as { full_name: string } | null)?.full_name, Tag: (h.animal as unknown as { tag_id: string } | null)?.tag_id,
              Channel: h.channel, Template: h.template, Phone: h.recipient_phone, Status: h.status, Error: h.error, Message: h.body,
            }))}
          />
        </CardHeader>
        <CardContent>
          <Table>
            <THead><TR><TH>When</TH><TH>Member</TH><TH>Channel</TH><TH>Template</TH><TH>Status</TH><TH>Message</TH></TR></THead>
            <TBody>
              {(history ?? []).map((h) => (
                <TR key={h.id}>
                  <TD>{fmtDateTime(h.created_at)}</TD>
                  <TD>{(h.member as unknown as { full_name: string } | null)?.full_name}<div className="text-xs text-slate-500">{h.recipient_phone} · {(h.animal as unknown as { tag_id: string } | null)?.tag_id}</div></TD>
                  <TD>{h.channel === "sms" ? "SMS" : "WhatsApp"}</TD>
                  <TD>{TEMPLATES[h.template as TemplateKey]?.label ?? h.template}</TD>
                  <TD><Badge tone={h.status === "Sent" ? "green" : h.status === "Failed" ? "red" : "amber"}>{h.status}</Badge>{h.error && <div className="text-xs text-red-700">{h.error}</div>}</TD>
                  <TD className="min-w-80 whitespace-normal text-slate-600">{h.body}</TD>
                </TR>
              ))}
              {!history?.length && <TR><TD colSpan={6} className="py-6 text-center text-slate-500">No messages yet.</TD></TR>}
            </TBody>
          </Table>
        </CardContent>
      </Card>
    </>
  );
}
