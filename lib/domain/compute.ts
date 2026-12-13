/**
 * ASALvest formulas (v2). Every number in the app comes from here.
 * Pure functions: the same code runs in the live app and in the sandbox.
 */
import type { Animal, CostLine, Dataset, Member, Settings, Expense } from "./types";
import { dipMonths, weighDays } from "./types";

// ---------- dates ----------
export function nairobiToday(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Nairobi" }).format(now);
}
const toUTC = (d: string) => Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10));
export const daysBetween = (from: string, to: string) => Math.round((toUTC(to) - toUTC(from)) / 86_400_000);
export const addDays = (d: string, n: number) => new Date(toUTC(d) + n * 86_400_000).toISOString().slice(0, 10);
const round2 = (n: number) => Math.round(n * 100) / 100;
export const num = (v: unknown) => {
  const n = typeof v === "number" ? v : parseFloat(String(v ?? ""));
  return Number.isFinite(n) ? n : 0;
};

export const settingsOf = (ds: Dataset): Settings => ds.settings[0];

// ---------- intake ----------
/** Live Weight Value per KG = Entry Price Value / Entry Weight */
export const valuePerKg = (entryValue: number, entryWeight: number) => (entryWeight > 0 ? entryValue / entryWeight : 0);
/** Estimated Exit Weight = Entry Weight + (ADG assumption x stay days) */
export const estimatedExitWeight = (entryWeight: number, stayDays: number, adg: number) => entryWeight + adg * stayDays;
/** Advance is capped at a % (default 50%) of the entry price value. */
export const maxAdvance = (entryValue: number, capPct: number) => Math.floor(entryValue * capPct);

/** Last day an animal is on feed (exclusive): exit date, or today if still in the feedlot. */
export const feedEnd = (a: Animal, today: string) => a.exit_date ?? today;
export const daysOnFeed = (a: Animal, today: string) => Math.max(0, daysBetween(a.entry_date, feedEnd(a, today)));
export const onFeedOn = (a: Animal, date: string, today: string) => a.entry_date <= date && date < feedEnd(a, today);

// ---------- weights ----------
export function weightInfo(ds: Dataset, a: Animal) {
  const logs = ds.weight_logs.filter((w) => w.animal_id === a.id && w.weight_kg > 0).sort((x, y) => x.day - y.day);
  const last = logs[logs.length - 1];
  const sale = ds.sales.find((s) => s.animal_id === a.id);
  let latest = last ? last.weight_kg : a.entry_weight;
  let latestDay: number | null = last ? last.day : null;
  if (sale?.sale_weight) {
    latest = sale.sale_weight;
    latestDay = Math.max(1, daysBetween(a.entry_date, sale.sale_date));
  }
  const gain = round2(latest - a.entry_weight);
  return { logs, latest, latestDay, gain, adg: latestDay ? gain / latestDay : null };
}

// ---------- costs ----------
export interface AnimalCost {
  lines: CostLine[];
  total: number;
  /** cost this animal adds per day at today's rates and herd size */
  dailyNow: number;
  frozen: boolean;
}

/** Number of animals on feed on each date (for splitting Shared costs). */
export function herdCountByDay(ds: Dataset, today: string): Map<string, number> {
  const m = new Map<string, number>();
  for (const a of ds.animals) {
    const end = feedEnd(a, today);
    for (let d = a.entry_date; d < end; d = addDays(d, 1)) m.set(d, (m.get(d) ?? 0) + 1);
  }
  return m;
}

/**
 * Accrued feedlot cost per animal.
 * - Schedule item, Individual: daily rate x days on feed.
 * - Schedule item, Shared: the daily rate is a cost for the whole herd, split
 *   equally between the animals on feed each day.
 * - Extra expense, Individual: charged to the chosen animal.
 * - Extra expense, Shared: split between the animals on feed on that date.
 * Sold animals use the cost frozen at sale.
 */
export function costsByAnimal(ds: Dataset, today: string): Map<string, AnimalCost> {
  const counts = herdCountByDay(ds, today);
  const out = new Map<string, AnimalCost>();
  const items = [...ds.cost_items].sort((a, b) => a.sort - b.sort);
  const sharedDaily = items.filter((i) => i.allocation === "shared").reduce((s, i) => s + num(i.rate_per_day), 0);
  const indivDaily = items.filter((i) => i.allocation === "individual").reduce((s, i) => s + num(i.rate_per_day), 0);
  const activeToday = ds.animals.filter((a) => a.status === "Active").length;

  for (const a of ds.animals) {
    const sale = ds.sales.find((s) => s.animal_id === a.id);
    if (sale) {
      out.set(a.id, { lines: sale.breakdown, total: sale.feedlot_expense, dailyNow: 0, frozen: true });
      continue;
    }
    out.set(a.id, accrue(ds, a, today, counts, items));
    const c = out.get(a.id)!;
    c.dailyNow = a.status === "Active" ? indivDaily + (activeToday > 0 ? sharedDaily / activeToday : 0) : 0;
  }
  return out;
}

function accrue(ds: Dataset, a: Animal, today: string, counts: Map<string, number>, items: Dataset["cost_items"]): AnimalCost {
  const days = daysOnFeed(a, today);
  const end = feedEnd(a, today);
  let invShareDays = 0; // sum over days of 1/herd size
  for (let d = a.entry_date; d < end; d = addDays(d, 1)) invShareDays += 1 / Math.max(1, counts.get(d) ?? 1);
  const lines: CostLine[] = items.map((i) => ({
    label: i.name + (i.allocation === "shared" ? " (shared)" : ""),
    source: i.source,
    amount: round2(i.allocation === "shared" ? num(i.rate_per_day) * invShareDays : num(i.rate_per_day) * days),
  }));
  for (const e of ds.expenses) {
    const amt = expenseShare(e, a, counts, today);
    if (amt > 0) lines.push({ label: `${e.description} (${e.expense_date}${e.allocation === "shared" ? ", shared" : ""})`, source: e.source, amount: round2(amt) });
  }
  return { lines: lines.filter((l) => l.amount > 0), total: round2(lines.reduce((s, l) => s + l.amount, 0)), dailyNow: 0, frozen: false };
}

function expenseShare(e: Expense, a: Animal, counts: Map<string, number>, today: string) {
  if (e.allocation === "individual") return e.animal_id === a.id ? num(e.amount) : 0;
  if (!onFeedOn(a, e.expense_date, today)) return 0;
  return num(e.amount) / Math.max(1, counts.get(e.expense_date) ?? 1);
}

/** Shared expenses dated when no animal was on feed (not charged to anyone). */
export function unallocatedExpenses(ds: Dataset, today: string) {
  const counts = herdCountByDay(ds, today);
  return ds.expenses.filter((e) => (e.allocation === "shared" ? !counts.get(e.expense_date) : !ds.animals.some((a) => a.id === e.animal_id)));
}

// ---------- settlement ----------
export interface Settlement {
  sellPrice: number;
  entryValue: number;
  feedlotExpense: number;
  profit: number;
  profitPct: number | null;
  memberShare: number;
  asalvestShare: number;
  advance: number;
  netPayout: number;
  /** part of the sale that pays back ASALvest's feedlot costs */
  costRecovery: number;
  whatIf: { soldAtEntry: number; withAsalvest: number; gain: number; upliftPct: number | null };
}

/**
 * Profit = Sell price - (Entry price + Feedlot expense)
 * Profit % = Profit / (Entry price + Feedlot expense)
 * Profit > 0: member 70% / ASALvest 30%. Profit <= 0: both 0.
 * Net cash payout = (Entry price - Advance paid) + Member share
 */
export function settle(sellPrice: number, entryValue: number, feedlotExpense: number, advance: number, memberPct: number): Settlement {
  const base = entryValue + feedlotExpense;
  const profit = round2(sellPrice - base);
  const memberShare = profit > 0 ? round2(profit * memberPct) : 0;
  const asalvestShare = profit > 0 ? round2(profit - memberShare) : 0;
  const netPayout = round2(entryValue - advance + memberShare);
  const withAsalvest = round2(advance + netPayout);
  return {
    sellPrice, entryValue, feedlotExpense, profit, profitPct: base > 0 ? profit / base : null, memberShare, asalvestShare, advance, netPayout,
    costRecovery: round2(sellPrice - entryValue - memberShare - asalvestShare),
    whatIf: { soldAtEntry: entryValue, withAsalvest, gain: round2(withAsalvest - entryValue), upliftPct: entryValue > 0 ? (withAsalvest - entryValue) / entryValue : null },
  };
}

export const advanceOf = (a: Animal) => (a.advance_paid ? num(a.advance_amount) : 0);

// ---------- herd view ----------
export interface HerdRow {
  animal: Animal;
  member: Member | undefined;
  days: number;
  remaining: number;
  weight: ReturnType<typeof weightInfo>;
  estExitWeight: number;
  projectedExitWeight: number;
  projectedSale: number;
  cost: AnimalCost;
  projectedCost: number;
  /** For active animals: estimate at exit. For sold: the actual settlement. */
  settlement: Settlement | null;
  sale: Dataset["sales"][number] | undefined;
}

export function herd(ds: Dataset, today: string): HerdRow[] {
  const s = settingsOf(ds);
  const costs = costsByAnimal(ds, today);
  const members = new Map(ds.members.map((m) => [m.id, m]));
  return ds.animals
    .map((a) => {
      const weight = weightInfo(ds, a);
      const days = daysOnFeed(a, today);
      const remaining = a.status === "Active" ? Math.max(0, a.stay_days - days) : 0;
      const estExitWeight = estimatedExitWeight(a.entry_weight, a.stay_days, s.adg_assumption);
      const projectedExitWeight =
        weight.latestDay != null ? weight.latest + s.adg_assumption * Math.max(0, a.stay_days - weight.latestDay) : estExitWeight;
      const cost = costs.get(a.id)!;
      const sale = ds.sales.find((x) => x.animal_id === a.id);
      const projectedCost = round2(cost.total + remaining * cost.dailyNow);
      const projectedSale = round2(projectedExitWeight * s.exit_price_per_kg);
      let settlement: Settlement | null = null;
      if (sale) settlement = settle(sale.sell_price, a.entry_value, sale.feedlot_expense, advanceOf(a), s.member_share_pct);
      else if (a.status === "Active") settlement = settle(projectedSale, a.entry_value, projectedCost, advanceOf(a), s.member_share_pct);
      return { animal: a, member: members.get(a.member_id), days, remaining, weight, estExitWeight, projectedExitWeight, projectedSale, cost, projectedCost, settlement, sale };
    })
    .sort((x, y) => x.animal.tag.localeCompare(y.animal.tag, undefined, { numeric: true }));
}

// ---------- care ----------
export function careStatus(ds: Dataset, a: Animal, today: string) {
  const s = settingsOf(ds);
  const days = daysOnFeed(a, today);
  const checks = ds.care_checks.filter((c) => c.animal_id === a.id);
  const vaccines = s.vaccine_schedule.map((v) => ({ ...v, due: v.day <= days, done: checks.find((c) => c.kind === "vaccine" && c.item === v.key)?.done_on ?? null }));
  const dips = dipMonths(a.stay_days).map((m) => ({ month: m, due: (m - 1) * 30 <= days, done: checks.find((c) => c.kind === "dip" && c.item === String(m))?.done_on ?? null }));
  const weighs = weighDays(a.stay_days).map((d) => {
    const w = ds.weight_logs.find((x) => x.animal_id === a.id && x.day === d);
    return { day: d, due: d <= days, weight: w?.weight_kg ?? null, verified: w?.verified ?? false };
  });
  const overdue = vaccines.filter((v) => v.due && !v.done).length + dips.filter((d) => d.due && !d.done).length + weighs.filter((w) => w.due && w.weight == null).length;
  return { vaccines, dips, weighs, overdue };
}

export function feedStatus(ds: Dataset, today: string, lastN = 7) {
  return Array.from({ length: lastN }, (_, i) => {
    const date = addDays(today, -i);
    const log = ds.feed_logs.find((f) => f.log_date === date);
    return { date, done: log ? log.done : null, notes: log?.notes ?? null };
  });
}

// ---------- totals ----------
export function totals(rows: HerdRow[]) {
  const by = (st: string) => rows.filter((r) => r.animal.status === st);
  const sold = by("Sold");
  return {
    animals: rows.length,
    active: by("Active").length,
    sold: sold.length,
    died: by("Died").length,
    entryValue: rows.reduce((s, r) => s + r.animal.entry_value, 0),
    accruedCost: rows.reduce((s, r) => s + r.cost.total, 0),
    advances: rows.reduce((s, r) => s + advanceOf(r.animal), 0),
    estPayoutsActive: by("Active").reduce((s, r) => s + (r.settlement?.netPayout ?? 0), 0),
    paidOut: sold.reduce((s, r) => s + (r.settlement?.netPayout ?? 0), 0),
    asalvestShare: sold.reduce((s, r) => s + (r.settlement?.asalvestShare ?? 0), 0),
    kgGained: rows.filter((r) => r.animal.status !== "Died").reduce((s, r) => s + Math.max(0, r.weight.gain), 0),
    animalDays: rows.reduce((s, r) => s + r.days, 0),
  };
}

/** Generates a 4-digit PIN not already used by another member. */
export function newPin(existing: string[], rand: () => number = Math.random): string {
  for (let i = 0; i < 1000; i++) {
    const pin = String(Math.floor(1000 + rand() * 9000));
    if (!existing.includes(pin)) return pin;
  }
  return String(Math.floor(1000 + rand() * 9000));
}

/** Kenyan phone numbers compared by their last 9 digits, so 0722… and +254722… match. */
export const phoneKey = (p: string) => p.replace(/\D/g, "").slice(-9);
