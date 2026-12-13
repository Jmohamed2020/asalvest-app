import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

/** Returns the logged-in ASALvest admin, or sends them to the login page. */
export async function requireAdmin() {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const uid = claims?.claims?.sub;
  if (!uid) redirect("/login");
  const { data } = await supabase.from("profiles").select("id, full_name, email, role").eq("id", uid).maybeSingle();
  if (!data || data.role !== "asalvest_admin") redirect("/login?error=no-profile");
  return { supabase, profile: data as { id: string; full_name: string | null; email: string | null; role: string } };
}
