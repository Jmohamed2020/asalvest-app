/**
 * What a member sees in the read-only Member View. Built from the full data
 * but only ever contains that one member's own animals.
 */
import type { Dataset } from "./types";
import { careStatus, feedStatus, herd, phoneKey, settingsOf } from "./compute";

export interface MemberViewModel {
  member: { full_name: string; phone: string; coop_name: string | null; county: string; categories: string[] };
  exitPricePerKg: number;
  feed: { date: string; done: boolean | null; notes: string | null }[];
  animals: {
    tag: string; breed: string; status: string; stay_days: number; day: number; entry_date: string; exit_date: string | null;
    takaful_status: string; entry_weight: number; latest_weight: number; gain: number; projected_exit_weight: number;
    weights: { day: number; weight: number | null; verified: boolean; due: boolean }[];
    vaccines: { label: string; day: number; due: boolean; done: string | null }[];
    dips: { month: number; due: boolean; done: string | null }[];
    entry_value: number; advance: number; feedlot_cost: number;
    payout: { kind: "estimated" | "settled"; sell_price: number; profit: number; member_share: number; net_payout: number; mpesa_ref: string | null; sale_date: string | null } | null;
  }[];
}

/** Finds the member for a login: phone + ear tag, or phone + 4-digit PIN. */
export function findMemberForLogin(ds: Dataset, phone: string, secret: string): string | null {
  const key = phoneKey(phone);
  const s = secret.trim().toUpperCase();
  if (key.length < 9 || !s) return null;
  const members = ds.members.filter((m) => phoneKey(m.phone) === key);
  for (const m of members) {
    if (/^\d{4}$/.test(s) && m.pin === s) return m.id;
    if (ds.animals.some((a) => a.member_id === m.id && a.tag.toUpperCase() === s)) return m.id;
  }
  return null;
}

export function memberView(ds: Dataset, memberId: string, today: string): MemberViewModel | null {
  const m = ds.members.find((x) => x.id === memberId);
  if (!m) return null;
  const rows = herd(ds, today).filter((r) => r.animal.member_id === m.id);
  return {
    member: { full_name: m.full_name, phone: m.phone, coop_name: m.coop_name, county: m.county, categories: m.categories },
    exitPricePerKg: settingsOf(ds).exit_price_per_kg,
    feed: feedStatus(ds, today, 7),
    animals: rows.map((r) => {
      const care = careStatus(ds, r.animal, today);
      const st = r.settlement;
      return {
        tag: r.animal.tag, breed: r.animal.breed, status: r.animal.status, stay_days: r.animal.stay_days, day: r.days,
        entry_date: r.animal.entry_date, exit_date: r.animal.exit_date, takaful_status: r.animal.takaful_status,
        entry_weight: r.animal.entry_weight, latest_weight: r.weight.latest, gain: r.weight.gain, projected_exit_weight: Math.round(r.projectedExitWeight),
        weights: care.weighs.map((w) => ({ day: w.day, weight: w.weight, verified: w.verified, due: w.due })),
        vaccines: care.vaccines.map((v) => ({ label: v.label, day: v.day, due: v.due, done: v.done })),
        dips: care.dips,
        entry_value: r.animal.entry_value, advance: st?.advance ?? 0, feedlot_cost: r.sale ? r.sale.feedlot_expense : r.cost.total,
        payout: st
          ? { kind: r.sale ? "settled" : "estimated", sell_price: st.sellPrice, profit: st.profit, member_share: st.memberShare, net_payout: st.netPayout, mpesa_ref: r.sale?.mpesa_ref ?? null, sale_date: r.sale?.sale_date ?? null }
          : null,
      };
    }),
  };
}
