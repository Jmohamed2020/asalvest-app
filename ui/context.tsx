"use client";

import { createContext, useCallback, useContext, useMemo, useState } from "react";
import type { Dataset } from "@/lib/domain/types";
import type { Command } from "@/lib/domain/commands";
import { herd, type HerdRow } from "@/lib/domain/compute";

export type RunResult = { ok: true; message: string; data?: Record<string, unknown> } | { ok: false; error: string };

export interface OutgoingMessage {
  member_id: string;
  animal_id: string | null;
  phone: string;
  body: string;
  template: string;
  channel: "sms" | "whatsapp";
}

/** The data source behind the screens: the browser sandbox or the live Supabase app. */
export interface Backend {
  mode: "sandbox" | "live";
  run: (cmd: Command) => Promise<{ ok: true; ds: Dataset; message: string; data?: Record<string, unknown> } | { ok: false; error: string }>;
  send: (msgs: OutgoingMessage[]) => Promise<{ ok: true; ds: Dataset; sent: number; failed: number; simulated: number } | { ok: false; error: string }>;
}

interface AppState {
  ds: Dataset;
  today: string;
  rows: HerdRow[];
  mode: Backend["mode"];
  run: (cmd: Command) => Promise<RunResult>;
  send: Backend["send"];
  setDs: (ds: Dataset) => void;
  toast: (msg: string, tone?: "ok" | "error") => void;
}

const Ctx = createContext<AppState | null>(null);

export function AppProvider({ initial, today, backend, children }: { initial: Dataset; today: string; backend: Backend; children: React.ReactNode }) {
  const [ds, setDs] = useState(initial);
  const [toasts, setToasts] = useState<{ id: number; msg: string; tone: "ok" | "error" }[]>([]);
  const toast = useCallback((msg: string, tone: "ok" | "error" = "ok") => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, msg, tone }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), tone === "error" ? 6000 : 3500);
  }, []);
  const run = useCallback(
    async (cmd: Command): Promise<RunResult> => {
      try {
        const r = await backend.run(cmd);
        if (!r.ok) return r;
        setDs(r.ds);
        return { ok: true, message: r.message, data: r.data };
      } catch (e) {
        return { ok: false, error: e instanceof Error ? e.message : "Something went wrong. Please try again." };
      }
    },
    [backend],
  );
  const send = useCallback<Backend["send"]>(
    async (msgs) => {
      const r = await backend.send(msgs);
      if (r.ok) setDs(r.ds);
      return r;
    },
    [backend],
  );
  const rows = useMemo(() => herd(ds, today), [ds, today]);
  const value = useMemo(() => ({ ds, today, rows, mode: backend.mode, run, send, setDs, toast }), [ds, today, rows, backend.mode, run, send, toast]);
  return (
    <Ctx.Provider value={value}>
      {children}
      <div className="no-print pointer-events-none fixed bottom-4 right-4 z-50 flex max-w-sm flex-col gap-2">
        {toasts.map((t) => (
          <div key={t.id} role="status" className={`rounded-lg px-4 py-3 text-sm shadow-lg ${t.tone === "error" ? "bg-red-600 text-white" : "bg-slate-900 text-white"}`}>
            {t.msg}
          </div>
        ))}
      </div>
    </Ctx.Provider>
  );
}

export function useApp() {
  const c = useContext(Ctx);
  if (!c) throw new Error("useApp outside AppProvider");
  return c;
}

/** Runs a command and shows the result as a toast. Returns true when it worked. */
export function useRun() {
  const { run, toast } = useApp();
  return useCallback(
    async (cmd: Command, opts: { quiet?: boolean } = {}) => {
      const r = await run(cmd);
      if (!r.ok) toast(r.error, "error");
      else if (!opts.quiet) toast(r.message);
      return r;
    },
    [run, toast],
  );
}
