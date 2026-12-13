"use server";

import { randomUUID } from "node:crypto";
import { requireAdmin } from "@/lib/auth/session";
import { loadDataset, saveDiff } from "@/lib/server/store";
import { runCommand, CommandError, type Command } from "@/lib/domain/commands";
import { nairobiToday } from "@/lib/domain/compute";
import { sendMessage } from "@/lib/messaging";
import type { Dataset } from "@/lib/domain/types";
import type { OutgoingMessage } from "@/ui/context";

type Res = { ok: true; ds: Dataset; message: string; data?: Record<string, unknown> } | { ok: false; error: string };

// "Load sample" and "Clear all" only exist in the sandbox; never on the live database.
const SANDBOX_ONLY = new Set(["replaceAll", "clearAll"]);

export async function runAction(cmd: Command): Promise<Res> {
  const { supabase } = await requireAdmin();
  if (SANDBOX_ONLY.has(cmd.type)) return { ok: false, error: "This button only works in the sandbox." };
  const before = await loadDataset(supabase);
  try {
    const r = runCommand(before, cmd, { today: nairobiToday(), now: new Date().toISOString(), newId: randomUUID });
    await saveDiff(supabase, before, r.ds);
    return { ok: true, ds: r.ds, message: r.message, data: r.data };
  } catch (e) {
    if (e instanceof CommandError) return { ok: false, error: e.message };
    console.error(e);
    return { ok: false, error: e instanceof Error ? e.message : "Could not save. Please try again." };
  }
}

export async function sendAction(msgs: OutgoingMessage[]) {
  const { supabase } = await requireAdmin();
  if (msgs.length > 500) return { ok: false as const, error: "Send at most 500 messages at a time." };
  const results: (OutgoingMessage & { r: Awaited<ReturnType<typeof sendMessage>> })[] = [];
  for (const m of msgs) {
    const r = await sendMessage(m.channel, m.phone, m.body);
    results.push({ ...m, r });
  }
  const before = await loadDataset(supabase);
  const after = runCommand(before, {
    type: "logMessages",
    entries: results.map(({ r, ...m }) => ({ member_id: m.member_id, animal_id: m.animal_id, channel: m.channel, template: m.template, recipient_phone: r.to, body: m.body, status: r.status, error: r.error ?? null })),
  }, { today: nairobiToday(), now: new Date().toISOString(), newId: randomUUID });
  await saveDiff(supabase, before, after.ds);
  const count = (s: string) => results.filter((x) => x.r.status === s).length;
  return { ok: true as const, ds: after.ds, sent: count("Sent"), failed: count("Failed"), simulated: count("Simulated") };
}
