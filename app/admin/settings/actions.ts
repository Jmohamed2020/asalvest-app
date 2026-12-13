"use server";

import { revalidatePath } from "next/cache";
import { requireProfile } from "@/lib/auth/session";
import { createServiceClient } from "@/lib/supabase/server";
import { str } from "@/lib/form";
import type { ActionResult } from "@/components/action-form";

export async function addCooperative(_: ActionResult, fd: FormData): Promise<ActionResult> {
  const { supabase } = await requireProfile("asalvest_admin");
  const name = str(fd, "name");
  if (!name) return { ok: false, message: "Enter the cooperative's name." };
  const { error } = await supabase.from("cooperatives").insert({ name, county: str(fd, "county") ?? "Garissa", contact_phone: str(fd, "contact_phone") });
  if (error) return { ok: false, message: error.message.includes("duplicate") ? "That cooperative already exists." : error.message };
  revalidatePath("/admin/settings");
  return { ok: true, message: `${name} added.` };
}

/** Creates a login. Needs SUPABASE_SERVICE_ROLE_KEY on the server. */
export async function createLogin(_: ActionResult, fd: FormData): Promise<ActionResult> {
  await requireProfile("asalvest_admin");
  const email = str(fd, "email")?.toLowerCase();
  const password = str(fd, "password");
  const role = str(fd, "role") === "asalvest_admin" ? "asalvest_admin" : "cooperative_user";
  const coop = role === "cooperative_user" ? str(fd, "cooperative_id") : null;
  if (!email || !password) return { ok: false, message: "Email and a temporary password are required." };
  if (password.length < 8) return { ok: false, message: "Password must be at least 8 characters." };
  if (role === "cooperative_user" && !coop) return { ok: false, message: "Choose the cooperative this person works for." };

  let admin;
  try {
    admin = createServiceClient();
  } catch (e) {
    return { ok: false, message: (e as Error).message };
  }
  const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { full_name: str(fd, "full_name") } });
  if (error) return { ok: false, message: error.message };
  const { error: e2 } = await admin.from("profiles").insert({ id: data.user.id, email, full_name: str(fd, "full_name"), role, cooperative_id: coop });
  if (e2) return { ok: false, message: e2.message };
  revalidatePath("/admin/settings");
  return { ok: true, message: `Login created for ${email}. Share the temporary password privately.` };
}

export async function resetPassword(_: ActionResult, fd: FormData): Promise<ActionResult> {
  await requireProfile("asalvest_admin");
  const id = str(fd, "id");
  const password = str(fd, "password");
  if (!id || !password || password.length < 8) return { ok: false, message: "New password must be at least 8 characters." };
  try {
    const { error } = await createServiceClient().auth.admin.updateUserById(id, { password });
    if (error) return { ok: false, message: error.message };
  } catch (e) {
    return { ok: false, message: (e as Error).message };
  }
  return { ok: true, message: "Password changed." };
}
