"use server";

import { revalidatePath } from "next/cache";
import { requireProfile } from "@/lib/auth/session";
import { loadHerd } from "@/lib/data/herd";
import { sendMessage, type Channel } from "@/lib/messaging";
import { renderMessage, type TemplateKey, TEMPLATES } from "@/lib/templates";
import { mergeVarsFor } from "./merge";

export interface BulkResult {
  ok: boolean;
  message: string;
  counts?: { Sent: number; Failed: number; Simulated: number };
}

/**
 * Sends the chosen template to the selected animals' owners. Messages are
 * rebuilt here from the database (not taken from the browser) and every
 * attempt is written to the Communication History.
 */
export async function sendBulk(input: { animalIds: string[]; template: TemplateKey; channel: Channel; customText: string; cycleId: string }): Promise<BulkResult> {
  const { supabase, profile } = await requireProfile("asalvest_admin");
  if (!input.animalIds.length) return { ok: false, message: "Select at least one member." };
  if (!(input.template in TEMPLATES)) return { ok: false, message: "Unknown template." };
  if (input.template === "custom" && !input.customText.trim()) return { ok: false, message: "Type your announcement first." };

  const { rows } = await loadHerd(supabase, input.cycleId);
  const selected = rows.filter((r) => input.animalIds.includes(r.id));
  const counts = { Sent: 0, Failed: 0, Simulated: 0 };
  const logs = [];

  for (const r of selected) {
    const body = renderMessage(input.template, mergeVarsFor(r), input.customText);
    const res = await sendMessage(input.channel, r.member?.phone ?? "", body);
    counts[res.status]++;
    logs.push({
      cycle_id: r.cycle_id, member_id: r.member_id, animal_id: r.id, channel: input.channel, template: input.template,
      recipient_phone: res.to, body, status: res.status, provider: res.provider, provider_message_id: res.providerMessageId ?? null,
      error: res.error ?? null, sent_by: profile.id,
    });
  }
  const { error } = await supabase.from("message_logs").insert(logs);
  if (error) return { ok: false, message: `Messages processed but the history could not be saved: ${error.message}`, counts };
  revalidatePath("/admin/messages");
  const parts = Object.entries(counts).filter(([, v]) => v > 0).map(([k, v]) => `${v} ${k.toLowerCase()}`);
  return { ok: counts.Failed === 0, message: `Done: ${parts.join(", ")}.`, counts };
}
