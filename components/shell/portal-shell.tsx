import { LogOut } from "lucide-react";
import { NavTabs, type NavItem } from "./nav-tabs";

export function PortalShell({
  portalName,
  userLabel,
  nav,
  children,
  signOut,
  banner,
}: {
  signOut: (fd: FormData) => void | Promise<void>;
  banner?: React.ReactNode;
  portalName: string;
  userLabel: string;
  nav: NavItem[];
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen">
      {banner}
      <header className="no-print sticky top-0 z-30 border-b border-brand-dark bg-brand text-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-white text-lg font-bold text-brand">A</div>
            <div className="leading-tight">
              <div className="font-semibold">ASALvest</div>
              <div className="text-xs text-emerald-100">{portalName}</div>
            </div>
          </div>
          <div className="flex items-center gap-3 text-sm">
            <span className="hidden text-emerald-50 sm:inline">{userLabel}</span>
            <form action={signOut}>
              <button className="flex items-center gap-1 rounded-md px-2 py-1 text-emerald-50 hover:bg-brand-dark" title="Sign out">
                <LogOut className="h-4 w-4" /> <span className="hidden sm:inline">Sign out</span>
              </button>
            </form>
          </div>
        </div>
        <NavTabs items={nav} />
      </header>
      <main className="mx-auto max-w-7xl px-4 py-5 print:max-w-none print:p-0">{children}</main>
    </div>
  );
}

export function PageHeader({ title, description, actions }: { title: string; description?: string; actions?: React.ReactNode }) {
  return (
    <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="text-xl font-bold text-slate-900 sm:text-2xl">{title}</h1>
        {description && <p className="mt-1 text-sm text-slate-500">{description}</p>}
      </div>
      {actions && <div className="no-print flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}
