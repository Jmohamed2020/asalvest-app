"use server";

import { revalidatePath } from "next/cache";
import { requireProfile } from "@/lib/auth/session";
import { numOrNull, str } from "@/lib/form";
import { COST_CATEGORIES } from "@/lib/constants";
import type { ActionResult } from "@/components/action-form";

export async function addCost(_: ActionResult, fd: FormData): Promise<ActionResult> {
  const { supabase, profile } = await requireProfile("asalvest_admin");
  const amount = numOrNull(fd, "amount");
  const category = str(fd, "category");
  if (!str(fd, "cycle_id")) return { ok: false, message: "Choose a cycle." };
  if (!category || !COST_CATEGORIES.includes(category)) return { ok: false, message: "Choose a category." };
  if (amount == null || amount < 0) return { ok: false, message: "Enter the amount in KSh." };
  if (!str(fd, "description")) return { ok: false, message: "Add a short description." };
  const { error } = await supabase.from("cycle_costs").insert({
    cycle_id: str(fd, "cycle_id"),
    cost_date: str(fd, "cost_date"),
    category,
    description: str(fd, "description"),
    amount,
    paid_by_ref: str(fd, "paid_by_ref"),
    notes: str(fd, "notes"),
    created_by: profile.id,
  });
  if (error) return { ok: false, message: error.message };
  revalidatePath("/admin", "layout");
  return { ok: true, message: `Recorded KSh ${amount.toLocaleString("en-KE")}.` };
}

export async function deleteCost(fd: FormData) {
  const { supabase } = await requireProfile("asalvest_admin");
  await supabase.from("cycle_costs").delete().eq("id", str(fd, "id")!);
  revalidatePath("/admin", "layout");
}
