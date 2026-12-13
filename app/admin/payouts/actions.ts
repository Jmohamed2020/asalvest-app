"use server";

import { revalidatePath } from "next/cache";
import { requireProfile } from "@/lib/auth/session";
import { loadHerd } from "@/lib/data/herd";
import { nairobiToday } from "@/lib/calc";
import type { ActionResult } from "@/components/action-form";

export interface SaleInput {
  animalId: string;
  cycleId: string;
  sale_date: string;
  final_sale_weight: string;
  sale_price: string;
  mpesa_ref: string;
  is_paid: boolean;
}

const n = (s: string) => {
  const v = parseFloat(s.replace(/,/g, ""));
  return Number.isFinite(v) ? v : null;
};

/**
 * Saves the sale for one animal. Entering a sale price marks the animal Sold.
 * Ticking "Paid" freezes the profit split so later cost entries can't change
 * money that has already gone out.
 */
export async function savePayout(input: SaleInput): Promise<ActionResult> {
  const { supabase, profile } = await requireProfile("asalvest_admin");
  const price = n(input.sale_price);
  const weight = n(input.final_sale_weight);
  const saleDate = input.sale_date || null;

  if (price == null) {
    if (input.is_paid) return { ok: false, message: "Enter the sale price before marking it paid." };
    // No sale: remove any sale record and put the animal back on feed.
    await supabase.from("payouts").delete().eq("animal_id", input.animalId);
    await supabase.from("animals").update({ status: "Active", exit_date: null }).eq("id", input.animalId).eq("status", "Sold");
    revalidatePath("/admin", "layout");
    return { ok: true, message: "Sale cleared." };
  }
  if (!saleDate) return { ok: false, message: "Enter the sale date." };
  if (input.is_paid && !input.mpesa_ref.trim()) return { ok: false, message: "Enter the M-Pesa reference before marking it paid." };

  const { error } = await supabase.from("payouts").upsert(
    {
      animal_id: input.animalId,
      sale_date: saleDate,
      final_sale_weight: weight,
      sale_price: price,
      mpesa_ref: input.mpesa_ref.trim() || null,
      is_paid: false, // set below, after the split is frozen
      updated_by: profile.id,
    },
    { onConflict: "animal_id" },
  );
  if (error) return { ok: false, message: error.message };
  const { error: e2 } = await supabase.from("animals").update({ status: "Sold", exit_date: saleDate }).eq("id", input.animalId);
  if (e2) return { ok: false, message: e2.message };

  if (input.is_paid) {
    const { rows } = await loadHerd(supabase, input.cycleId);
    const r = rows.find((x) => x.id === input.animalId);
    const w = r?.waterfall;
    if (!w) return { ok: false, message: "Could not calculate the payout." };
    await supabase
      .from("payouts")
      .update({
        is_paid: true,
        paid_on: nairobiToday(),
        allocated_costs_snapshot: w.allocatedCosts,
        gross_profit_snapshot: w.grossProfit,
        member_share_snapshot: w.memberShare,
        asalvest_share_snapshot: w.asalvestShare,
        total_payout_snapshot: w.totalPayout,
      })
      .eq("animal_id", input.animalId);
  } else {
    await supabase
      .from("payouts")
      .update({ paid_on: null, allocated_costs_snapshot: null, gross_profit_snapshot: null, member_share_snapshot: null, asalvest_share_snapshot: null, total_payout_snapshot: null })
      .eq("animal_id", input.animalId);
  }
  revalidatePath("/admin", "layout");
  return { ok: true, message: input.is_paid ? "Saved and marked paid." : "Sale saved." };
}
