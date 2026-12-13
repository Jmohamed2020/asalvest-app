import Link from "next/link";
import { PageHeader } from "@/components/shell/portal-shell";
import { CycleSelect } from "@/components/cycle-select";
import { ExportCsvButton } from "@/components/export-buttons";
import { buttonVariants } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/form";
import { SEX_CLASSES } from "@/lib/constants";
import { createClient } from "@/lib/supabase/server";
import { loadCooperatives, loadHerd, loadCycles, pickCycle } from "@/lib/data/herd";
import { WEIGH_DAYS } from "@/lib/calc";
import { WeighingGrid } from "./weighing-grid";
import { CaseDrawer } from "./case-drawer";

type SP = { cycle?: string; q?: string; coop?: string; status?: string; sex?: string; tag?: string };

export default async function AnimalsPage({ searchParams }: { searchParams: Promise<SP> }) {
  const supabase = await createClient();
  const sp = await searchParams;
  const cycles = await loadCycles(supabase);
  let requested = sp.cycle;
  if (sp.tag && !requested) {
    // Opening a tag directly: show the cycle that animal belongs to.
    const { data } = await supabase.from("animals").select("cycle_id").eq("tag_id", sp.tag).maybeSingle();
    requested = data?.cycle_id;
  }
  const cycleId = pickCycle(cycles, requested);
  const [{ rows }, coops] = await Promise.all([loadHerd(supabase, cycleId), loadCooperatives(supabase)]);

  const q = (sp.q ?? "").toLowerCase().trim();
  const filtered = rows.filter(
    (r) =>
      (!q || r.tag_id.toLowerCase().includes(q) || r.member?.full_name.toLowerCase().includes(q)) &&
      (!sp.coop || r.cooperative_id === sp.coop) &&
      (!sp.status || r.status === sp.status) &&
      (!sp.sex || r.sex_class === sp.sex),
  );
  const selected = sp.tag ? rows.find((r) => r.tag_id === sp.tag) : undefined;
  const close = new URLSearchParams(Object.entries(sp).filter(([k, v]) => k !== "tag" && v) as [string, string][]);
  close.set("cycle", cycleId);

  return (
    <>
      <PageHeader
        title="Animal Register"
        description="Type the biweekly weights straight into the grid and press Save. Tap a tag to open its vet, Takaful and history file."
        actions={
          <>
            <CycleSelect cycles={cycles} value={cycleId} />
            <ExportCsvButton
              filename="animal-register"
              rows={filtered.map((r) => ({
                "Tag ID": r.tag_id, "Owner name": r.member?.full_name, "Owner phone (M-Pesa)": r.member?.phone, Cooperative: r.cooperative?.name,
                Cycle: r.cycle.name, Breed: r.breed, "Sex class": r.sex_class, "Entry date": r.entry_date, "Entry weight (kg)": r.entry_weight,
                "Entry value (KSh)": r.entry_value, "Paid at entry? (Y/N)": r.paid_at_entry ? "Y" : "N", "Advance (KSh)": r.advance, Status: r.status,
                ...Object.fromEntries(WEIGH_DAYS.map((d) => [`Day ${d} (kg)`, r.weights[d] ?? ""])),
                "Latest weight (kg)": r.perf.latestWeight, "Total gain (kg)": r.perf.totalGain,
                "Avg daily gain (kg/day)": r.perf.adg != null ? r.perf.adg.toFixed(3) : "", "Projected sale value (KSh)": r.perf.projectedSale,
                Notes: r.notes ?? "",
              }))}
            />
            <Link href="/admin/animals/new" className={buttonVariants({ size: "sm" })}>+ Register animal</Link>
          </>
        }
      />
      <form className="no-print mb-4 flex flex-wrap gap-2">
        <input type="hidden" name="cycle" value={cycleId} />
        <Input name="q" defaultValue={sp.q} placeholder="Search tag or owner…" className="w-56" />
        <Select name="coop" defaultValue={sp.coop ?? ""} className="w-44">
          <option value="">All cooperatives</option>
          {coops.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </Select>
        <Select name="status" defaultValue={sp.status ?? ""} className="w-36">
          <option value="">All statuses</option><option>Active</option><option>Sold</option><option>Died</option>
        </Select>
        <Select name="sex" defaultValue={sp.sex ?? ""} className="w-36">
          <option value="">All sex classes</option>
          {SEX_CLASSES.map((s) => <option key={s}>{s}</option>)}
        </Select>
        <button className={buttonVariants({ variant: "outline" })}>Filter</button>
        {(sp.q || sp.coop || sp.status || sp.sex) && <Link href={`/admin/animals?cycle=${cycleId}`} className={buttonVariants({ variant: "ghost" })}>Clear</Link>}
      </form>
      <p className="mb-2 text-xs text-slate-500">
        Showing {filtered.length} of {rows.length} animals. Latest weight, gain, ADG and projected sale value update automatically. ADG in red is below target.
      </p>
      <WeighingGrid
        showCycle={cycleId === "all"}
        rows={filtered.map((r) => ({
          id: r.id, tag_id: r.tag_id, owner: r.member?.full_name ?? "", coop: r.cooperative?.name ?? "", cycle: r.cycle.name, status: r.status,
          sex_class: r.sex_class, entry_date: r.entry_date, entry_weight: Number(r.entry_weight), weights: r.weights,
          latestWeight: r.perf.latestWeight, totalGain: r.perf.totalGain, adg: r.perf.adg, targetAdg: Number(r.cycle.target_adg), projectedSale: r.perf.projectedSale,
        }))}
      />
      {selected && <CaseDrawer row={selected} closeHref={`/admin/animals?${close.toString()}`} />}
    </>
  );
}
