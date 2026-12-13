import Link from "next/link";
import { MemberStatement } from "@/components/statement/member-statement";
import { buttonVariants } from "@/components/ui/button";
import { Select } from "@/components/ui/form";
import { Card, CardContent } from "@/components/ui/card";
import { createClient } from "@/lib/supabase/server";
import { loadStatement } from "@/lib/data/statement";

export default async function StatementReport({ searchParams }: { searchParams: Promise<{ tag?: string }> }) {
  const supabase = await createClient();
  const { tag } = await searchParams;
  const { data: animals } = await supabase.from("animals").select("tag_id, status, member:members(full_name)").order("tag_id");
  const s = tag ? await loadStatement(supabase, tag) : null;
  return (
    <>
      <div className="no-print mb-4 flex flex-wrap items-center gap-2">
        <Link href="/admin/reports" className="mr-2 text-sm text-brand hover:underline">← All reports</Link>
        <form className="flex flex-wrap gap-2">
          <Select name="tag" defaultValue={tag ?? ""} className="w-72">
            <option value="" disabled>Choose an animal…</option>
            {(animals ?? []).map((a) => (
              <option key={a.tag_id} value={a.tag_id}>{a.tag_id} – {(a.member as unknown as { full_name: string } | null)?.full_name} ({a.status})</option>
            ))}
          </Select>
          <button className={buttonVariants()}>Show statement</button>
        </form>
      </div>
      {s ? <MemberStatement s={s} /> : (
        <Card><CardContent className="pt-5 text-sm text-slate-500">{tag ? `No animal with tag ${tag}.` : "Choose an animal to see its member statement."}</CardContent></Card>
      )}
    </>
  );
}
