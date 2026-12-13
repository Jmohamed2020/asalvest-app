import { notFound } from "next/navigation";
import { MemberStatement } from "@/components/statement/member-statement";
import { requireProfile } from "@/lib/auth/session";
import { loadStatement } from "@/lib/data/load-statement";

export default async function CoopStatementPage({ params }: { params: Promise<{ tag: string }> }) {
  const { tag } = await params;
  const { supabase } = await requireProfile("cooperative_user");
  const s = await loadStatement(supabase, decodeURIComponent(tag));
  if (!s) notFound();
  return <MemberStatement s={s} />;
}
