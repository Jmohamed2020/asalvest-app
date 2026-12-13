import type { SupabaseClient } from "@supabase/supabase-js";
import { TABLES, type Dataset, type TableName } from "@/lib/domain/types";

/** Postgres returns some numbers as strings; this keeps the app's types honest. */
const NUMERIC: Partial<Record<TableName, string[]>> = {
  settings: ["exit_price_per_kg", "adg_assumption", "member_share_pct", "advance_cap_pct"],
  animals: ["entry_weight", "entry_value", "advance_amount", "stay_days"],
  weight_logs: ["weight_kg", "day"],
  cost_items: ["rate_per_day", "sort"],
  expenses: ["amount"],
  sales: ["sale_weight", "sell_price", "feedlot_expense"],
};

async function fetchTable(db: SupabaseClient, table: TableName) {
  const rows: Record<string, unknown>[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await db.from(table).select("*").order("id").range(from, from + 999);
    if (error) throw new Error(`Could not load ${table}: ${error.message}`);
    rows.push(...(data ?? []));
    if (!data || data.length < 1000) break;
  }
  const nums = NUMERIC[table] ?? [];
  for (const r of rows) {
    for (const k of nums) if (r[k] != null) r[k] = Number(r[k]);
    if (typeof r.created_at === "string") r.created_at = new Date(r.created_at).toISOString();
  }
  return rows;
}

export async function loadDataset(db: SupabaseClient): Promise<Dataset> {
  const parts = await Promise.all(TABLES.map((t) => fetchTable(db, t)));
  return Object.fromEntries(TABLES.map((t, i) => [t, parts[i]])) as unknown as Dataset;
}

// Parents before children when inserting; the reverse when deleting.
const INSERT_ORDER: TableName[] = ["settings", "members", "animals", "cost_items", "weight_logs", "care_checks", "feed_logs", "expenses", "sales", "message_logs"];

/** Writes only what changed between two versions of the data. */
export async function saveDiff(db: SupabaseClient, before: Dataset, after: Dataset) {
  const plan = INSERT_ORDER.map((t) => {
    const old = new Map((before[t] as { id: string | number }[]).map((r) => [String(r.id), JSON.stringify(r)]));
    const next = after[t] as { id: string | number }[];
    const keep = new Set(next.map((r) => String(r.id)));
    return {
      t,
      upserts: next.filter((r) => old.get(String(r.id)) !== JSON.stringify(r)),
      deletes: [...old.keys()].filter((id) => !keep.has(id)),
    };
  });
  for (const p of [...plan].reverse()) {
    if (!p.deletes.length) continue;
    const { error } = await db.from(p.t).delete().in("id", p.deletes);
    if (error) throw new Error(`Could not save ${p.t}: ${error.message}`);
  }
  for (const p of plan) {
    if (!p.upserts.length) continue;
    const { error } = await db.from(p.t).upsert(p.upserts);
    if (error) throw new Error(`Could not save ${p.t}: ${error.message}`);
  }
}
