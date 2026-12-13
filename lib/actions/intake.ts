"use server";

import { revalidatePath } from "next/cache";
import { requireProfile } from "@/lib/auth/session";
import { bool, numOrNull, str } from "@/lib/form";
import type { ActionResult } from "@/components/action-form";

/**
 * Registers an animal entering the feedlot, creating the member first if needed.
 * Cooperative staff can only register into their own cooperative (enforced here
 * and again by the database security rules).
 */
export async function registerAnimal(_: ActionResult, fd: FormData): Promise<ActionResult> {
  const { supabase, profile } = await requireProfile();
  const isAdmin = profile.role === "asalvest_admin";
  const coopId = isAdmin ? str(fd, "cooperative_id") : profile.cooperative_id;
  if (!coopId) return { ok: false, message: "Please choose a cooperative." };

  const tag = str(fd, "tag_id")?.toUpperCase();
  if (!tag) return { ok: false, message: "Ear tag ID is required." };
  const entryWeight = numOrNull(fd, "entry_weight");
  const price = numOrNull(fd, "entry_price_per_kg");
  if (!entryWeight || entryWeight <= 0) return { ok: false, message: "Entry weight must be more than 0 kg." };
  if (price == null || price < 0) return { ok: false, message: "Please enter the buy price per kg." };

  // Cycle: admin can choose, cooperatives use the current cycle.
  let cycleId = isAdmin ? str(fd, "cycle_id") : null;
  if (!cycleId) {
    const { data: cycles } = await supabase.rpc("cycle_names");
    cycleId = (cycles as { id: string; is_current: boolean }[] | null)?.find((c) => c.is_current)?.id ?? null;
  }
  if (!cycleId) return { ok: false, message: "No current cycle is set. Ask ASALvest to mark a cycle as current." };

  // Member: existing or new
  let memberId = str(fd, "member_id");
  if (!memberId || memberId === "new") {
    const name = str(fd, "full_name");
    const phone = str(fd, "phone");
    const gender = str(fd, "gender");
    if (!name || !phone || !gender) return { ok: false, message: "For a new member, name, phone and gender are required." };
    const { data: m, error } = await supabase
      .from("members")
      .insert({ cooperative_id: coopId, full_name: name, phone, national_id: str(fd, "national_id"), gender, is_youth: bool(fd, "is_youth") })
      .select("id")
      .single();
    if (error) {
      return { ok: false, message: error.message.includes("members_coop_national_id") ? "A member with that National ID already exists – choose them from the list." : error.message };
    }
    memberId = m.id;
  }

  // Optional intake photo
  let photoPath: string | null = null;
  const photo = fd.get("photo");
  if (photo instanceof File && photo.size > 0) {
    if (photo.size > 5 * 1024 * 1024) return { ok: false, message: "Photo is too large (max 5 MB)." };
    const ext = (photo.name.split(".").pop() || "jpg").toLowerCase().replace(/[^a-z0-9]/g, "");
    photoPath = `${tag}/${Date.now()}.${ext}`;
    const { error } = await supabase.storage.from("animal-photos").upload(photoPath, photo, { contentType: photo.type || "image/jpeg" });
    if (error) return { ok: false, message: `Photo upload failed: ${error.message}` };
  }

  const paid = bool(fd, "paid_at_entry");
  const { error } = await supabase.from("animals").insert({
    tag_id: tag,
    member_id: memberId,
    cooperative_id: coopId,
    cycle_id: cycleId,
    breed: str(fd, "breed") ?? "Somali Boran",
    sex_class: str(fd, "sex_class") ?? "Bull",
    entry_date: str(fd, "entry_date"),
    entry_weight: entryWeight,
    entry_price_per_kg: price,
    paid_at_entry: paid,
    advance_amount: paid ? numOrNull(fd, "advance_amount") ?? 0 : 0,
    photo_path: photoPath,
    notes: str(fd, "notes"),
    created_by: profile.id,
  });
  if (error) {
    return { ok: false, message: error.message.includes("animals_tag_id_key") ? `Tag ${tag} is already registered. Each ear tag must be unique.` : error.message };
  }
  revalidatePath("/", "layout");
  return { ok: true, message: `Animal ${tag} registered.` };
}
