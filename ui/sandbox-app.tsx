"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Dataset } from "@/lib/domain/types";
import { emptyDataset } from "@/lib/domain/types";
import { runCommand, CommandError, type Command } from "@/lib/domain/commands";
import { nairobiToday } from "@/lib/domain/compute";
import { sampleDataset } from "@/lib/domain/sample";
import { findMemberForLogin, memberView } from "@/lib/domain/member-view";
import { AppProvider, useApp, type Backend } from "./context";
import { AppHeader, type Portal } from "./shell";
import { AdminApp } from "./admin/admin-app";
import { MemberLogin, MemberView } from "./member/member-portal";

const KEY = "asalvest-sandbox-v2";

function loadStored(today: string): Dataset {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const ds = JSON.parse(raw) as Dataset;
      if (Array.isArray(ds.animals) && Array.isArray(ds.cost_items) && ds.settings?.length) return ds;
    }
  } catch {
    /* storage blocked or corrupted: fall back to sample */
  }
  return sampleDataset(today);
}
function save(ds: Dataset) {
  try {
    localStorage.setItem(KEY, JSON.stringify(ds));
  } catch {
    /* storage may be blocked in some preview frames; data then lives in memory only */
  }
}
const uid = () => (typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `id-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`);

/**
 * The interactive sandbox: the full app running in the browser, with data
 * kept in this browser only (localStorage). Used when Supabase is not set up
 * and for the live preview.
 */
export function SandboxApp() {
  const today = useMemo(() => nairobiToday(), []);
  const [initial] = useState(() => loadStored(today));
  const dsRef = useRef(initial);
  const backend = useMemo<Backend>(() => ({
    mode: "sandbox",
    run: async (cmd: Command) => {
      try {
        const r = runCommand(dsRef.current, cmd, { today, now: new Date().toISOString(), newId: uid });
        dsRef.current = r.ds;
        save(r.ds);
        return { ok: true, ds: r.ds, message: r.message, data: r.data };
      } catch (e) {
        if (e instanceof CommandError) return { ok: false, error: e.message };
        throw e;
      }
    },
    send: async (msgs) => {
      const r = runCommand(dsRef.current, {
        type: "logMessages",
        entries: msgs.map((m) => ({ member_id: m.member_id, animal_id: m.animal_id, channel: m.channel, template: m.template, recipient_phone: m.phone, body: m.body, status: "Simulated" as const, error: null })),
      }, { today, now: new Date().toISOString(), newId: uid });
      dsRef.current = r.ds;
      save(r.ds);
      return { ok: true, ds: r.ds, sent: 0, failed: 0, simulated: msgs.length };
    },
  }), [today]);
  useEffect(() => save(initial), [initial]);

  return (
    <AppProvider initial={initial} today={today} backend={backend}>
      <SandboxInner />
    </AppProvider>
  );
}

function SandboxInner() {
  const { ds, today, run, toast } = useApp();
  const [portal, setPortal] = useState<Portal>("admin");
  const [memberId, setMemberId] = useState<string | null>(null);
  const [epoch, setEpoch] = useState(0); // remount screens after load/clear so forms reset
  const vm = memberId ? memberView(ds, memberId, today) : null;

  const reset = useCallback(async (kind: "load" | "clear") => {
    const r = await run(kind === "clear" ? { type: "clearAll" } : { type: "replaceAll", data: sampleDataset(today) });
    if (r.ok) {
      setMemberId(null);
      setEpoch((e) => e + 1);
      toast(kind === "clear" ? "All data cleared. Start by registering a member in Module 1." : "Garissa sample data loaded.");
    }
  }, [run, today, toast]);

  const demoMember = ds.members[0];
  const demoTag = demoMember ? ds.animals.find((a) => a.member_id === demoMember.id)?.tag : undefined;

  return (
    <div className="min-h-screen">
      <AppHeader portal={portal} onPortal={setPortal} sandbox onLoadDummy={() => reset("load")} onClearAll={() => reset("clear")} />
      <main className="mx-auto max-w-7xl px-4 py-5" key={epoch}>
        {portal === "admin" ? (
          <AdminApp />
        ) : vm ? (
          <MemberView vm={vm} onLogout={() => setMemberId(null)} />
        ) : (
          <MemberLogin
            onLogin={async (phone, secret) => {
              const id = findMemberForLogin(ds, phone, secret);
              if (!id) return "No match. Check the phone number and the ear tag or PIN.";
              setMemberId(id);
              return null;
            }}
            hint={demoMember ? (
              <>
                <b>Sandbox logins</b> (members get their PIN by SMS):
                <ul className="mt-1 space-y-0.5">
                  {ds.members.slice(0, 4).map((m) => (
                    <li key={m.id}>{m.full_name}: <span className="font-mono">{m.phone}</span> + PIN <span className="font-mono">{m.pin}</span>{m.id === demoMember.id && demoTag ? <> or tag <span className="font-mono">{demoTag}</span></> : null}</li>
                  ))}
                </ul>
              </>
            ) : <>No members yet. Register one in the Admin Portal first.</>}
          />
        )}
      </main>
      <footer className="no-print mx-auto max-w-7xl px-4 pb-8 text-xs text-slate-500">
        Sandbox: everything is saved in this browser only. Nothing is sent to members. {ds.members.length === 0 && ds.animals.length === 0 ? "You are starting blank." : ""}
      </footer>
    </div>
  );
}

export { emptyDataset };
