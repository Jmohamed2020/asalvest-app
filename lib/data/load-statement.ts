import type { SupabaseClient } from "@supabase/supabase-js";
import { buildStatement, type StatementData } from "./statement";

/** Loads one animal's statement through the secure database function and runs the formulas. */
export async function loadStatement(supabase: SupabaseClient, tag: string) {
  const { data, error } = await supabase.rpc("member_statement", { p_tag: tag });
  if (error || !data) return null;
  const s = data as StatementData;
  let photoUrl: string | null = null;
  if (s.animal.photo_path) {
    const { data: signed } = await supabase.storage.from("animal-photos").createSignedUrl(s.animal.photo_path, 3600);
    photoUrl = signed?.signedUrl ?? null;
  }
  return buildStatement(s, photoUrl);
}
