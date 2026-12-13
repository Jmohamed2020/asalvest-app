import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export interface Profile {
  id: string;
  full_name: string | null;
  email: string | null;
  role: "cooperative_user" | "asalvest_admin";
  cooperative_id: string | null;
  cooperative: { id: string; name: string } | null;
}

/** Returns the logged-in person's profile, or sends them to the login page. */
export async function requireProfile(role?: Profile["role"]) {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const uid = claims?.claims?.sub;
  if (!uid) redirect("/login");
  const { data } = await supabase
    .from("profiles")
    .select("id, full_name, email, role, cooperative_id, cooperative:cooperatives(id, name)")
    .eq("id", uid)
    .maybeSingle();
  if (!data) redirect("/login?error=no-profile");
  const profile = data as unknown as Profile;
  if (role && profile.role !== role) redirect(profile.role === "asalvest_admin" ? "/admin" : "/coop");
  return { supabase, profile };
}
