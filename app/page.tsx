import { redirect } from "next/navigation";
import { requireProfile } from "@/lib/auth/session";

export default async function Home() {
  const { profile } = await requireProfile();
  redirect(profile.role === "asalvest_admin" ? "/admin" : "/coop");
}
