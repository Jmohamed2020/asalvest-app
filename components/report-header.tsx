import Link from "next/link";
import { CycleSelect } from "@/components/cycle-select";
import { ExportCsvButton, PrintButton, type CsvRow } from "@/components/export-buttons";
import { fmtDate } from "@/lib/utils";
import { nairobiToday } from "@/lib/calc";

/** Title block shared by all reports: on screen it has filters and buttons, on paper a clean letterhead. */
export function ReportHeader({
  title, subtitle, cycles, cycleId, csv, csvName, extraFilters,
}: {
  title: string;
  subtitle: string;
  cycles?: { id: string; name: string }[];
  cycleId?: string;
  csv?: CsvRow[];
  csvName?: string;
  extraFilters?: React.ReactNode;
}) {
  return (
    <div className="mb-5">
      <div className="no-print mb-2 text-sm"><Link href="/admin/reports" className="text-brand hover:underline">← All reports</Link></div>
      <div className="flex flex-col gap-3 border-b-4 border-brand pb-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="hidden text-sm font-bold text-brand print:block">ASALvest · asalvest.co.ke</div>
          <h1 className="text-xl font-bold sm:text-2xl">{title}</h1>
          <p className="text-sm text-slate-500">{subtitle} · Generated {fmtDate(nairobiToday())}</p>
        </div>
        <div className="no-print flex flex-wrap items-center gap-2">
          {cycles && cycleId && <CycleSelect cycles={cycles} value={cycleId} />}
          {csv && <ExportCsvButton rows={csv} filename={csvName ?? "report"} />}
          <PrintButton />
        </div>
      </div>
      {extraFilters && <div className="no-print mt-3">{extraFilters}</div>}
    </div>
  );
}
