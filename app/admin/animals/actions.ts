"use server";

import { revalidatePath } from "next/cache";
import { requireProfile } from "@/lib/auth/session";
import { WEIGH_DAYS, addDays } from "@/lib/calc";
import { numOrNull, str } from "@/lib/form";
import type { ActionResult } from "@/components/action-form";

/** Saves the Day 14 … Day 84 weights for one animal. Empty boxes remove that weighing. */
export async function saveWeights(animalId: string, entryDate: string, values: Record<number, string>): Promise<ActionResult> {
  const { supabase, profile } = await requireProfile("asalvest_admin");
  const upserts: { animal_id: string; day_number: number; weight_kg: number; weighed_on: string; recorded_by: string }[] = [];
  const removals: number[] = [];
  for (const d of WEIGH_DAYS) {
    const raw = (values[d] ?? "").trim();
    if (raw === "") {
      removals.push(d);
      continue;
    }
    const kg = parseFloat(raw);
    if (!Number.isFinite(kg) || kg <= 0) return { ok: false, message: `Day ${d}: "${raw}" is not a valid weight.` };
    if (kg > 1500) return { ok: false, message: `Day ${d}: ${kg} kg looks too heavy – please check.` };
    upserts.push({ animal_id: animalId, day_number: d, weight_kg: kg, weighed_on: addDays(entryDate, d), recorded_by: profile.id });
  }
  if (upserts.length) {
    const { error } = await supabase.from("weight_logs").upsert(upserts, { onConflict: "animal_id,day_number" });
    if (error) return { ok: false, message: error.message };
  }
  if (removals.length) {
    const { error } = await supabase.from("weight_logs").delete().eq("animal_id", animalId).in("day_number", removals);
    if (error) return { ok: false, message: error.message };
  }
  revalidatePath("/admin", "layout");
  return { ok: true, message: "Saved" };
}

export async function updateAnimal(_: ActionResult, fd: FormData): Promise<ActionResult> {
  const { supabase } = await requireProfile("asalvest_admin");
  const id = str(fd, "id")!;
  const status = str(fd, "status") ?? "Active";
  const exitDate = str(fd, "exit_date");
  if (status !== "Active" && !exitDate) return { ok: false, message: "Please enter the date the animal was sold or died." };
  const entryWeight = numOrNull(fd, "entry_weight");
  const entryPrice = numOrNull(fd, "entry_price_per_kg");
  const paid = fd.get("paid_at_entry") === "on";
  const { error } = await supabase
    .from("animals")
    .update({
      status,
      exit_date: status === "Active" ? null : exitDate,
      breed: str(fd, "breed"),
      sex_class: str(fd, "sex_class"),
      entry_date: str(fd, "entry_date"),
      ...(entryWeight ? { entry_weight: entryWeight } : {}),
      ...(entryPrice != null ? { entry_price_per_kg: entryPrice } : {}),
      paid_at_entry: paid,
      advance_amount: paid ? numOrNull(fd, "advance_amount") ?? 0 : 0,
      takaful_policy_no: str(fd, "takaful_policy_no"),
      insured_value: numOrNull(fd, "insured_value"),
      coverage_status: str(fd, "coverage_status"),
      notes: str(fd, "notes"),
    })
    .eq("id", id);
  if (error) return { ok: false, message: error.message };
  revalidatePath("/admin", "layout");
  return { ok: true, message: "Animal updated." };
}

export async function addHealthLog(_: ActionResult, fd: FormData): Promise<ActionResult> {
  const { supabase, profile } = await requireProfile("asalvest_admin");
  const animalId = str(fd, "animal_id")!;
  const logType = str(fd, "log_type");
  const eventDate = str(fd, "event_date");
  if (!logType || !eventDate) return { ok: false, message: "Type and date are required." };
  const { error } = await supabase.from("health_insurance_logs").insert({
    animal_id: animalId,
    log_type: logType,
    event_date: eventDate,
    description: str(fd, "description"),
    vet_name: str(fd, "vet_name"),
    cost: numOrNull(fd, "cost") ?? 0,
    incident_cause: str(fd, "incident_cause"),
    claim_payout: numOrNull(fd, "claim_payout") ?? 0,
    recorded_by: profile.id,
  });
  if (error) return { ok: false, message: error.message };

  // A mortality record marks the animal as Died (if it isn't already).
  if (logType === "Mortality") {
    await supabase.from("animals").update({ status: "Died", exit_date: eventDate }).eq("id", animalId).eq("status", "Active");
  }
  if (logType === "Takaful Claim") {
    const payout = numOrNull(fd, "claim_payout") ?? 0;
    await supabase.from("animals").update({ coverage_status: payout > 0 ? "Settled" : "Claim Filed" }).eq("id", animalId);
  }
  revalidatePath("/admin", "layout");
  return { ok: true, message: "Record added." };
}

export async function deleteHealthLog(fd: FormData) {
  const { supabase } = await requireProfile("asalvest_admin");
  await supabase.from("health_insurance_logs").delete().eq("id", str(fd, "id")!);
  revalidatePath("/admin", "layout");
}
