import { MessagesView, type MessageLog } from "@/views/messages";
import { createClient } from "@/lib/supabase/server";
import { loadCooperatives, loadHerd, loadCycles, pickCycle } from "@/lib/data/herd";
import { channelConfigured, messagingMode } from "@/lib/messaging";
import { sendBulk } from "./actions";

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
  return (
    <MessagesView
      cycles={cycles} cycleId={cycleId} rows={rows} coops={coops} history={(history ?? []) as unknown as MessageLog[]}
      mode={messagingMode()} smsReady={channelConfigured("sms")} waReady={channelConfigured("whatsapp")} sendBulk={sendBulk}
    />
  );
}
