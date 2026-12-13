"use server";

import { revalidatePath } from "next/cache";
import { requireProfile } from "@/lib/auth/session";
import { numOrNull, pct, str } from "@/lib/form";
import type { ActionResult } from "@/components/action-form";

export async function saveCycle(_: ActionResult, fd: FormData): Promise<ActionResult> {
  const { supabase } = await requireProfile("asalvest_admin");
  const id = str(fd, "id");
  const member = pct(fd, "member_share_pct") ?? 0.7;
  const asalvest = pct(fd, "asalvest_share_pct") ?? 0.3;
  if (Math.abs(member + asalvest - 1) > 0.0001) {
    return { ok: false, message: "Member share + ASALvest share must add up to 100%." };
  }
  const row = {
    name: str(fd, "name"),
    start_date: str(fd, "start_date"),
    length_days: numOrNull(fd, "length_days") ?? 90,
    planned_head_count: numOrNull(fd, "planned_head_count") ?? 0,
    target_adg: numOrNull(fd, "target_adg") ?? 1.5,
    entry_price_per_kg: numOrNull(fd, "entry_price_per_kg") ?? 200,
    sale_price_per_kg: numOrNull(fd, "sale_price_per_kg") ?? 278,
    pricing_basis: str(fd, "pricing_basis") === "carcass" ? "carcass" : "live",
    dressing_pct: pct(fd, "dressing_pct") ?? 0.55,
    shrinkage_pct: pct(fd, "shrinkage_pct") ?? 0,
    member_share_pct: member,
    asalvest_share_pct: asalvest,
    mortality_provision_pct: pct(fd, "mortality_provision_pct") ?? 0.02,
    cost_allocation_method: str(fd, "cost_allocation_method") === "animal_days" ? "animal_days" : "per_head",
    modelled_entry_weight: numOrNull(fd, "modelled_entry_weight") ?? 300,
    budget_feed_vet_per_head: numOrNull(fd, "budget_feed_vet_per_head") ?? 0,
    budget_fixed_fees_per_head: numOrNull(fd, "budget_fixed_fees_per_head") ?? 0,
    status: str(fd, "status") ?? "Running",
  };
  if (!row.name) return { ok: false, message: "Please give the cycle a name." };

  const makeCurrent = fd.get("is_current") === "on";
  if (makeCurrent) {
    let q = supabase.from("cycles").update({ is_current: false }).eq("is_current", true);
    if (id) q = q.neq("id", id);
    await q;
  }

  const { error } = id
    ? await supabase.from("cycles").update({ ...row, is_current: makeCurrent }).eq("id", id)
    : await supabase.from("cycles").insert({ ...row, is_current: makeCurrent });
  if (error) return { ok: false, message: error.message.includes("cycles_name_key") ? "A cycle with that name already exists." : error.message };
  revalidatePath("/admin", "layout");
  return { ok: true, message: id ? "Cycle settings saved." : "New cycle created." };
}
