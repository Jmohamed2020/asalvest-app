"use server";

import { createServiceClient } from "@/lib/supabase/server";
import { loadDataset } from "@/lib/server/store";
import { findMemberForLogin, memberView, type MemberViewModel } from "@/lib/domain/member-view";
import { nairobiToday, phoneKey } from "@/lib/domain/compute";
import { clearMemberSession, setMemberSession } from "@/lib/server/member-session";

const MAX_TRIES = 5;
const WINDOW_MIN = 15;

export async function memberLogin(phone: string, secret: string): Promise<{ ok: true; vm: MemberViewModel } | { ok: false; error: string }> {
  const key = phoneKey(String(phone ?? ""));
  if (key.length < 9 || !String(secret ?? "").trim()) return { ok: false, error: "Enter your phone number and ear tag or PIN." };
  const db = createServiceClient();
  const since = new Date(Date.now() - WINDOW_MIN * 60_000).toISOString();
  const { count } = await db.from("member_login_attempts").select("id", { count: "exact", head: true }).eq("phone_key", key).gte("attempted_at", since);
  if ((count ?? 0) >= MAX_TRIES) return { ok: false, error: `Too many tries. Please wait ${WINDOW_MIN} minutes and try again.` };

  const ds = await loadDataset(db);
  const id = findMemberForLogin(ds, phone, secret);
  if (!id) {
    await db.from("member_login_attempts").insert({ phone_key: key });
    return { ok: false, error: "No match. Check the phone number and the ear tag or PIN." };
  }
  await db.from("member_login_attempts").delete().eq("phone_key", key);
  await setMemberSession(id);
  return { ok: true, vm: memberView(ds, id, nairobiToday())! };
}

export async function memberLogout() {
  await clearMemberSession();
}
