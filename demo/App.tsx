import { useSyncExternalStore } from "react";
import { Building2, ShieldCheck, RotateCcw } from "lucide-react";
import { PortalShell } from "@/components/shell/portal-shell";
import { MemberStatement } from "@/components/statement/member-statement";
import { Card, CardContent } from "@/components/ui/card";
import { ADMIN_NAV, COOP_NAV } from "@/lib/nav";
import { pickCycle } from "@/lib/data/types";
import { nairobiToday } from "@/lib/calc";
import { AdminDashboardView } from "@/views/admin-dashboard";
import { AssumptionsView } from "@/views/assumptions";
import { AnimalsView } from "@/views/animals";
import { AdminIntakeView, CoopIntakeView } from "@/views/intake";
import { CostsView } from "@/views/costs";
import { PayoutsView } from "@/views/payouts";
import { MessagesView } from "@/views/messages";
import { ReportsIndexView } from "@/views/reports-index";
import { StatementReportView } from "@/views/report-statement";
import { PnlView } from "@/views/report-pnl";
import { CostAnalysisView } from "@/views/report-cost-analysis";
import { CoopReportView } from "@/views/report-cooperatives";
import { InclusionView } from "@/views/report-inclusion";
import { CashflowView } from "@/views/report-cashflow";
import { SettingsView } from "@/views/settings";
import { CoopDashboardView } from "@/views/coop-dashboard";
import { CoopAnimalsView } from "@/views/coop-animals";
import { useDemoRouter } from "./router";
import { actions, coopAnimals, demoStore, drawerData, herd, messageHistory, peopleList, sortedCycles, statement, type Session } from "./store";

function useStore() {
  useSyncExternalStore(demoStore.subscribe, demoStore.getVersion);
  return demoStore;
}

function enter(s: Session, push: (h: string) => void) {
  demoStore.setSession(s);
  push(s?.role === "admin" ? "/admin" : s ? "/coop" : "/");
}

function DemoBanner() {
  const { push } = useDemoRouter();
  const session = demoStore.getSession();
  const btn = "rounded-md px-2.5 py-1 text-xs font-semibold transition-colors";
  const on = "bg-amber-900 text-amber-50";
  const off = "bg-amber-100 text-amber-900 hover:bg-amber-200";
  return (
    <div className="no-print flex flex-wrap items-center justify-between gap-2 bg-amber-300 px-4 py-2 text-sm text-amber-950">
      <span><b>Demo mode</b> – sample Garissa data, saved only in this browser. Nothing is sent.</span>
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="text-xs">View as:</span>
        <button className={`${btn} ${session?.role === "coop" && session.coopId === "coop-a" ? on : off}`} onClick={() => enter({ role: "coop", coopId: "coop-a" }, push)}>Coop A</button>
        <button className={`${btn} ${session?.role === "coop" && session.coopId === "coop-b" ? on : off}`} onClick={() => enter({ role: "coop", coopId: "coop-b" }, push)}>Coop B</button>
        <button className={`${btn} ${session?.role === "admin" ? on : off}`} onClick={() => enter({ role: "admin" }, push)}>ASALvest Admin</button>
        <button className={`${btn} ${off} flex items-center gap-1`} onClick={() => { demoStore.reset(); }} title="Put the sample data back">
          <RotateCcw className="h-3 w-3" /> Reset data
        </button>
      </div>
    </div>
  );
}

function Landing() {
  const { push } = useDemoRouter();
  return (
    <main className="flex min-h-screen items-center justify-center bg-brand-soft px-4 py-10">
      <div className="w-full max-w-md">
        <div className="mb-6 text-center">
          <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-brand text-2xl font-bold text-white">A</div>
          <h1 className="text-2xl font-bold text-brand-dark">ASALvest</h1>
          <p className="text-sm text-slate-600">Climate-smart livestock fattening, Garissa</p>
        </div>
        <Card>
          <CardContent className="flex flex-col gap-3 pt-5">
            <div className="rounded-md bg-amber-100 p-3 text-sm text-amber-900">
              <b>Interactive demo.</b> No login needed. Everything you type is saved in this browser only, and no SMS is really sent.
            </div>
            <button
              className="flex items-center gap-3 rounded-lg bg-brand px-4 py-4 text-left text-white hover:bg-brand-dark"
              onClick={() => enter({ role: "coop", coopId: "coop-a" }, push)}
            >
              <Building2 className="h-6 w-6 shrink-0" />
              <span><span className="block font-semibold">Enter Cooperative Portal Demo</span><span className="text-sm text-emerald-100">Garissa Coop A</span></span>
            </button>
            <button
              className="flex items-center gap-3 rounded-lg border-2 border-brand bg-white px-4 py-4 text-left text-brand-dark hover:bg-brand-soft"
              onClick={() => enter({ role: "admin" }, push)}
            >
              <ShieldCheck className="h-6 w-6 shrink-0" />
              <span><span className="block font-semibold">Enter ASALvest Admin Portal Demo</span><span className="text-sm text-slate-600">All cooperatives, costs, payouts, reports</span></span>
            </button>
            <button className="text-sm text-brand underline-offset-2 hover:underline" onClick={() => enter({ role: "coop", coopId: "coop-b" }, push)}>
              or view as Garissa Coop B
            </button>
          </CardContent>
        </Card>
      </div>
    </main>
  );
}

function NotFound() {
  return <Card><CardContent className="pt-5 text-sm text-slate-500">This page isn&apos;t available here.</CardContent></Card>;
}

function AdminRoutes({ path, sp }: { path: string; sp: Record<string, string> }) {
  const db = demoStore.db;
  const cycles = sortedCycles();
  const cyc = (fallbackAll = false) => pickCycle(cycles, sp.cycle ?? (fallbackAll ? "all" : undefined));
  const coops = [...db.cooperatives].sort((a, b) => a.name.localeCompare(b.name));
  switch (path) {
    case "/admin": {
      const id = cyc();
      const h = herd(id);
      return <AdminDashboardView cycles={cycles} cycleId={id} rows={h.rows} kpis={h.kpis} costs={h.costs} />;
    }
    case "/admin/assumptions": {
      const isNew = sp.new === "1" || cycles.length === 0;
      return <AssumptionsView cycles={cycles} cycleId={isNew ? null : pickCycle(cycles, sp.cycle === "all" ? undefined : sp.cycle)} isNew={isNew} saveCycle={actions.saveCycle} />;
    }
    case "/admin/animals": {
      let requested: string | undefined = sp.cycle;
      if (sp.tag && !requested) requested = db.animals.find((a) => a.tag_id === sp.tag)?.cycle_id;
      const id = pickCycle(cycles, requested);
      const h = herd(id);
      const sel = sp.tag ? h.rows.find((r) => r.tag_id === sp.tag) : undefined;
      return (
        <AnimalsView cycles={cycles} cycleId={id} rows={h.rows} coops={coops} sp={sp} drawer={sel ? drawerData(sel.id) : undefined}
          saveWeights={actions.saveWeights} drawerActions={{ updateAnimal: actions.updateAnimal, addHealthLog: actions.addHealthLog, deleteHealthLog: actions.deleteHealthLog }} />
      );
    }
    case "/admin/animals/new":
      return <AdminIntakeView members={[...db.members].sort((a, b) => a.full_name.localeCompare(b.full_name))} coops={coops} cycles={cycles} today={nairobiToday()} registerAnimal={actions.registerAnimal} />;
    case "/admin/costs": {
      const id = cyc();
      const h = herd(id);
      return <CostsView cycles={cycles} cycleId={id} costs={h.costs} basis={h.basis} rows={h.rows} sp={sp} addCost={actions.addCost} deleteCost={actions.deleteCost} />;
    }
    case "/admin/payouts": {
      const id = cyc();
      const h = herd(id);
      return <PayoutsView cycles={cycles} cycleId={id} rows={h.rows} today={h.today} savePayout={actions.savePayout} />;
    }
    case "/admin/messages": {
      const id = cyc();
      return <MessagesView cycles={cycles} cycleId={id} rows={herd(id).rows} coops={coops} history={messageHistory(id)} mode="mock" smsReady={false} waReady={false} sendBulk={actions.sendBulk} />;
    }
    case "/admin/reports":
      return <ReportsIndexView />;
    case "/admin/reports/statement": {
      const members = new Map(db.members.map((m) => [m.id, m.full_name]));
      const animals = [...db.animals].sort((a, b) => a.tag_id.localeCompare(b.tag_id, undefined, { numeric: true })).map((a) => ({ tag_id: a.tag_id, status: a.status, owner: members.get(a.member_id) ?? "" }));
      return <StatementReportView animals={animals} tag={sp.tag ?? undefined} s={sp.tag ? statement(sp.tag) : null} />;
    }
    case "/admin/reports/pnl": {
      const id = cyc(true);
      const h = herd(id);
      return <PnlView cycles={cycles} cycleId={id} rows={h.rows} costs={h.costs} sp={sp} />;
    }
    case "/admin/reports/cost-analysis": {
      const id = cyc();
      const h = herd(id);
      return <CostAnalysisView cycles={cycles} cycleId={id} rows={h.rows} costs={h.costs} basis={h.basis} />;
    }
    case "/admin/reports/cooperatives": {
      const id = cyc();
      return <CoopReportView cycles={cycles} cycleId={id} rows={herd(id).rows} />;
    }
    case "/admin/reports/inclusion": {
      const id = cyc(true);
      return <InclusionView cycles={cycles} cycleId={id} rows={herd(id).rows} />;
    }
    case "/admin/reports/cashflow": {
      const id = cyc(true);
      const h = herd(id);
      return <CashflowView cycles={cycles} cycleId={id} rows={h.rows} today={h.today} />;
    }
    case "/admin/settings":
      return <SettingsView coops={coops} people={peopleList()} addCooperative={actions.addCooperative} createLogin={actions.createLogin} resetPassword={actions.resetPassword} />;
    default:
      return <NotFound />;
  }
}

function CoopRoutes({ path, sp, coopId }: { path: string; sp: Record<string, string>; coopId: string }) {
  const db = demoStore.db;
  const coop = db.cooperatives.find((c) => c.id === coopId);
  if (path === "/coop") return <CoopDashboardView coopName={coop?.name} animals={coopAnimals(coopId)} />;
  if (path === "/coop/intake") {
    const current = db.cycles.find((c) => c.is_current);
    const members = db.members.filter((m) => m.cooperative_id === coopId).sort((a, b) => a.full_name.localeCompare(b.full_name));
    return <CoopIntakeView members={members} coopName={coop?.name} current={current} today={nairobiToday()} registerAnimal={actions.registerAnimal} />;
  }
  if (path === "/coop/animals") return <CoopAnimalsView all={coopAnimals(coopId)} sp={sp} />;
  if (path.startsWith("/coop/statement/")) {
    const s = statement(decodeURIComponent(path.slice("/coop/statement/".length)));
    return s ? <MemberStatement s={s} /> : <NotFound />;
  }
  return <NotFound />;
}

export function App() {
  useStore();
  const { path, search, push } = useDemoRouter();
  const session = demoStore.getSession();
  const sp: Record<string, string> = Object.fromEntries(new URLSearchParams(search));
  const signOut = () => enter(null, push);

  if (!session || path === "/") {
    return (<><DemoBanner /><Landing /></>);
  }
  if (session.role === "admin") {
    const p = path.startsWith("/admin") ? path : "/admin";
    return (
      <PortalShell portalName="Admin portal" userLabel="ASALvest Admin (demo)" nav={ADMIN_NAV} signOut={signOut} banner={<DemoBanner />}>
        <AdminRoutes path={p} sp={sp} />
      </PortalShell>
    );
  }
  const coop = demoStore.db.cooperatives.find((c) => c.id === session.coopId);
  const p = path.startsWith("/coop") ? path : "/coop";
  return (
    <PortalShell portalName={coop?.name ?? "Cooperative portal"} userLabel={`${coop?.name ?? ""} Officer (demo)`} nav={COOP_NAV} signOut={signOut} banner={<DemoBanner />}>
      <CoopRoutes path={p} sp={sp} coopId={session.coopId} />
    </PortalShell>
  );
}
