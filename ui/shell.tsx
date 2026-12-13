"use client";

import { useState } from "react";
import { Database, Eraser, Eye, LayoutDashboard, LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export type Portal = "admin" | "member";

/** Top header: brand, portal switcher, and (sandbox only) the data buttons. */
export function AppHeader({
  portal, onPortal, hrefs, sandbox, onLoadDummy, onClearAll, onSignOut,
}: {
  portal: Portal;
  onPortal?: (p: Portal) => void;
  hrefs?: Record<Portal, string>;
  sandbox?: boolean;
  onLoadDummy?: () => void;
  onClearAll?: () => void;
  onSignOut?: () => void;
}) {
  const [ask, setAsk] = useState<null | "load" | "clear">(null);
  const tab = (p: Portal, label: string, Icon: typeof Eye) => {
    const cls = cn("flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium", portal === p ? "bg-white text-brand-dark shadow-sm" : "text-white/85 hover:bg-white/10");
    return hrefs ? (
      <a href={hrefs[p]} className={cls} aria-current={portal === p ? "page" : undefined}><Icon className="h-4 w-4" />{label}</a>
    ) : (
      <button type="button" className={cls} aria-pressed={portal === p} onClick={() => onPortal?.(p)}><Icon className="h-4 w-4" />{label}</button>
    );
  };
  return (
    <header className="no-print sticky top-0 z-40 bg-brand text-white shadow">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-3 px-4 py-2.5">
        <div className="mr-2 flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/15 font-bold">A</div>
          <div className="leading-tight">
            <div className="font-semibold">ASALvest</div>
            <div className="text-[11px] text-white/70">Garissa livestock feedlot{sandbox ? " · Sandbox" : ""}</div>
          </div>
        </div>
        <div className="flex rounded-lg bg-black/15 p-1" role="group" aria-label="Portal switcher">
          {tab("admin", "ASALvest Admin Portal", LayoutDashboard)}
          {tab("member", "Member Read-Only View", Eye)}
        </div>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          {sandbox && !ask && (
            <>
              <Button size="sm" variant="secondary" onClick={() => setAsk("load")}><Database className="h-4 w-4" /> Load Dummy Data</Button>
              <Button size="sm" className="bg-red-600 hover:bg-red-700" onClick={() => setAsk("clear")}><Eraser className="h-4 w-4" /> Clear All Data (Start Blank)</Button>
            </>
          )}
          {sandbox && ask && (
            <div className="flex flex-wrap items-center gap-2 rounded-lg bg-white px-3 py-1.5 text-sm text-slate-900" role="alertdialog" aria-label="Confirm">
              <span>{ask === "clear" ? "Delete every member, animal, log and sale and start blank?" : "Replace everything with the Garissa sample data?"}</span>
              <Button size="sm" variant={ask === "clear" ? "destructive" : "default"} onClick={() => { (ask === "clear" ? onClearAll : onLoadDummy)?.(); setAsk(null); }}>
                {ask === "clear" ? "Yes, clear all" : "Yes, load sample"}
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setAsk(null)}>Cancel</Button>
            </div>
          )}
          {onSignOut && <Button size="sm" variant="ghost" className="text-white hover:bg-white/10" onClick={onSignOut}><LogOut className="h-4 w-4" /> Sign out</Button>}
        </div>
      </div>
    </header>
  );
}
