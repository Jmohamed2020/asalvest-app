import Link from "next/link";
import { PageHeader } from "@/components/shell/portal-shell";
import { ExportCsvButton } from "@/components/export-buttons";
import { StatusBadge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/form";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { requireProfile } from "@/lib/auth/session";
import { loadCoopAnimals } from "@/lib/data/coop";
import { fmtDate, fmtKsh, fmtNum } from "@/lib/utils";

export default async function CoopAnimalsPage({ searchParams }: { searchParams: Promise<{ q?: string; status?: string }> }) {
  const { supabase } = await requireProfile("cooperative_user");
  const sp = await searchParams;
  const q = (sp.q ?? "").toLowerCase();
  const all = await loadCoopAnimals(supabase);
  const animals = all.filter(
    (a) => (!sp.status || a.status === sp.status) && (!q || a.tag_id.toLowerCase().includes(q) || a.member?.full_name.toLowerCase().includes(q)),
  );

  return (
    <>
      <PageHeader
        title="Animals & member statements"
        description="Status and latest weight of your members' animals. Tap Statement to print or save a member's statement."
        actions={
          <ExportCsvButton
            filename="coop-animals"
            rows={animals.map((a) => ({
              "Tag ID": a.tag_id, Owner: a.member?.full_name, Phone: a.member?.phone, Breed: a.breed, "Sex class": a.sex_class,
              "Entry date": a.entry_date, "Entry weight (kg)": a.entry_weight, "Entry value (KSh)": a.entry_value,
              Status: a.status, "Latest weight (kg)": a.latestWeight, "Gain (kg)": a.gain,
            }))}
          />
        }
      />
      <form className="no-print mb-4 flex flex-wrap gap-2">
        <Input name="q" defaultValue={sp.q} placeholder="Search tag or owner…" className="w-60" />
        <Select name="status" defaultValue={sp.status ?? ""} className="w-40">
          <option value="">All statuses</option>
          <option>Active</option>
          <option>Sold</option>
          <option>Died</option>
        </Select>
        <button className={buttonVariants({ variant: "outline" })}>Filter</button>
      </form>
      <Table>
        <THead>
          <TR>
            <TH>Tag</TH><TH>Owner</TH><TH>Breed</TH><TH>Entry</TH><TH className="text-right">Entry kg</TH>
            <TH className="text-right">Latest kg</TH><TH className="text-right">Gain kg</TH><TH className="text-right">Entry value</TH><TH>Status</TH><TH></TH>
          </TR>
        </THead>
        <TBody>
          {animals.map((a) => (
            <TR key={a.id}>
              <TD className="font-semibold">{a.tag_id}</TD>
              <TD>{a.member?.full_name}<div className="text-xs text-slate-500">{a.member?.phone}</div></TD>
              <TD>{a.breed} · {a.sex_class}</TD>
              <TD>{fmtDate(a.entry_date)}</TD>
              <TD className="text-right">{fmtNum(a.entry_weight)}</TD>
              <TD className="text-right">{fmtNum(a.latestWeight)}{a.latestDay && <div className="text-xs text-slate-500">Day {a.latestDay}</div>}</TD>
              <TD className="text-right">{a.gain >= 0 ? "+" : ""}{fmtNum(a.gain)}</TD>
              <TD className="text-right">{fmtKsh(a.entry_value)}</TD>
              <TD><StatusBadge status={a.status} /></TD>
              <TD>
                <Link href={`/coop/statement/${encodeURIComponent(a.tag_id)}`} className={buttonVariants({ size: "sm", variant: "secondary" })}>
                  Statement
                </Link>
              </TD>
            </TR>
          ))}
          {animals.length === 0 && (
            <TR><TD colSpan={10} className="py-6 text-center text-slate-500">No animals match.</TD></TR>
          )}
        </TBody>
      </Table>
    </>
  );
}
