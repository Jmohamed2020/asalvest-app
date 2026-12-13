import Link from "next/link";
import { MemberStatement } from "@/components/statement/member-statement";
import { buttonVariants } from "@/components/ui/button";
import { Select } from "@/components/ui/form";
import { Card, CardContent } from "@/components/ui/card";
import type { LoadedStatement } from "@/lib/data/statement";
import { FilterForm } from "@/components/filter-form";

export function StatementReportView({ animals, tag, s }: { animals: { tag_id: string; status: string; owner: string }[]; tag?: string; s: LoadedStatement | null }) {
  return (
    <>
      <div className="no-print mb-4 flex flex-wrap items-center gap-2">
        <Link href="/admin/reports" className="mr-2 text-sm text-brand hover:underline">← All reports</Link>
        <FilterForm className="flex flex-wrap gap-2">
          <Select name="tag" defaultValue={tag ?? ""} className="w-72">
            <option value="" disabled>Choose an animal…</option>
            {animals.map((a) => (
              <option key={a.tag_id} value={a.tag_id}>{a.tag_id} – {a.owner} ({a.status})</option>
            ))}
          </Select>
          <button className={buttonVariants()}>Show statement</button>
        </FilterForm>
      </div>
      {s ? <MemberStatement s={s} /> : (
        <Card><CardContent className="pt-5 text-sm text-slate-500">{tag ? `No animal with tag ${tag}.` : "Choose an animal to see its member statement."}</CardContent></Card>
      )}
    </>
  );
}
