import { StatementReportView } from "@/views/report-statement";
import { createClient } from "@/lib/supabase/server";
import { loadStatement } from "@/lib/data/load-statement";

export default async function StatementReport({ searchParams }: { searchParams: Promise<{ tag?: string }> }) {
  const supabase = await createClient();
  const { tag } = await searchParams;
  const { data } = await supabase.from("animals").select("tag_id, status, member:members(full_name)").order("tag_id");
  const animals = (data ?? []).map((a) => ({ tag_id: a.tag_id, status: a.status, owner: (a.member as unknown as { full_name: string } | null)?.full_name ?? "" }));
  const s = tag ? await loadStatement(supabase, tag) : null;
  return <StatementReportView animals={animals} tag={tag} s={s} />;
}
