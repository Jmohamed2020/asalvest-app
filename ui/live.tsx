"use client";

import { useMemo, useState } from "react";
import type { Dataset } from "@/lib/domain/types";
import type { Command } from "@/lib/domain/commands";
import type { MemberViewModel } from "@/lib/domain/member-view";
import { AppProvider, type Backend, type OutgoingMessage } from "./context";
import { AppHeader } from "./shell";
import { AdminApp } from "./admin/admin-app";
import { MemberLogin, MemberView } from "./member/member-portal";

const HREFS = { admin: "/admin", member: "/member" };

/** The admin portal on the live site (data in Supabase, saved through server actions). */
export function LiveAdmin({ initial, today, runAction, sendAction, signOut }: {
  initial: Dataset;
  today: string;
  runAction: (cmd: Command) => ReturnType<Backend["run"]>;
  sendAction: (msgs: OutgoingMessage[]) => ReturnType<Backend["send"]>;
  signOut: () => Promise<void>;
}) {
  const backend = useMemo<Backend>(() => ({ mode: "live", run: runAction, send: sendAction }), [runAction, sendAction]);
  return (
    <AppProvider initial={initial} today={today} backend={backend}>
      <div className="min-h-screen">
        <AppHeader portal="admin" hrefs={HREFS} onSignOut={() => signOut()} />
        <main className="mx-auto max-w-7xl px-4 py-5"><AdminApp /></main>
      </div>
    </AppProvider>
  );
}

/** The read-only member view on the live site. */
export function LiveMember({ vm: initialVm, login, logout }: {
  vm: MemberViewModel | null;
  login: (phone: string, secret: string) => Promise<{ ok: true; vm: MemberViewModel } | { ok: false; error: string }>;
  logout: () => Promise<void>;
}) {
  const [vm, setVm] = useState(initialVm);
  return (
    <div className="min-h-screen">
      <AppHeader portal="member" hrefs={HREFS} />
      <main className="mx-auto max-w-5xl px-4 py-5">
        {vm ? (
          <MemberView vm={vm} onLogout={async () => { await logout(); setVm(null); }} />
        ) : (
          <MemberLogin onLogin={async (p, s) => { const r = await login(p, s); if (r.ok) { setVm(r.vm); return null; } return r.error; }} />
        )}
      </main>
    </div>
  );
}
