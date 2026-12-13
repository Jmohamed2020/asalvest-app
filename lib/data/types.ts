import type { CycleSettings, CostRow } from "@/lib/calc";

export type CycleRow = CycleSettings & { status: string; is_current: boolean; planned_head_count: number; entry_price_per_kg: number; created_at: string };

export interface CostLedgerRow extends CostRow {
  id: string;
  description: string;
  paid_by_ref: string | null;
  notes: string | null;
}

/** Picks the cycle from the URL (?cycle=), else the current cycle, else the newest. */
export function pickCycle(cycles: CycleRow[], requested?: string): string {
  if (requested === "all") return "all";
  if (requested && cycles.some((c) => c.id === requested)) return requested;
  return cycles.find((c) => c.is_current)?.id ?? cycles[cycles.length - 1]?.id ?? "all";
}


export interface Cooperative { id: string; name: string; county: string; contact_phone: string | null }
