/**
 * ASALvest business formulas.
 *
 * Every number the app shows comes from this one file, so the maths lives
 * in a single place. Each function notes which spreadsheet cell it mirrors
 * in ASALvest_Cycle_Tracker.xlsx.
 */

export const WEIGH_DAYS = [14, 28, 42, 56, 70, 84] as const;
export const MORTALITY_ALERT_RATE = 0.02; // 'Cycle Dashboard'!C8: ">2% needs action"

export type Status = "Active" | "Sold" | "Died";

export interface CycleSettings {
  id: string;
  name: string;
  start_date: string | null;
  length_days: number;
  planned_head_count?: number;
  target_adg: number;
  entry_price_per_kg?: number;
  sale_price_per_kg: number;
  pricing_basis: "live" | "carcass";
  dressing_pct: number;
  shrinkage_pct: number;
  member_share_pct: number;
  asalvest_share_pct: number;
  mortality_provision_pct?: number;
  cost_allocation_method: "per_head" | "animal_days";
  modelled_entry_weight?: number;
  budget_feed_vet_per_head?: number;
  budget_fixed_fees_per_head?: number;
}

export interface WeightEntry {
  day_number: number;
  weight_kg: number;
}

export interface PayoutRecord {
  sale_date: string | null;
  final_sale_weight: number | null;
  sale_price: number | null;
  mpesa_ref: string | null;
  is_paid: boolean;
  paid_on?: string | null;
  allocated_costs_snapshot: number | null;
  gross_profit_snapshot?: number | null;
  member_share_snapshot?: number | null;
  asalvest_share_snapshot?: number | null;
  total_payout_snapshot?: number | null;
}

export const num = (v: unknown): number => {
  const n = typeof v === "number" ? v : parseFloat(String(v ?? ""));
  return Number.isFinite(n) ? n : 0;
};

const round2 = (n: number) => Math.round(n * 100) / 100;

/** Today's date in Kenya as YYYY-MM-DD. */
export function nairobiToday(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Nairobi" }).format(now);
}

export function daysBetween(from: string, to: string): number {
  const a = Date.UTC(+from.slice(0, 4), +from.slice(5, 7) - 1, +from.slice(8, 10));
  const b = Date.UTC(+to.slice(0, 4), +to.slice(5, 7) - 1, +to.slice(8, 10));
  return Math.round((b - a) / 86_400_000);
}

export function addDays(date: string, days: number): string {
  const d = new Date(Date.UTC(+date.slice(0, 4), +date.slice(5, 7) - 1, +date.slice(8, 10) + days));
  return d.toISOString().slice(0, 10);
}

/** Days on feed: entry date to exit date (sold/died) or to today if still active. */
export function daysOnFeed(entryDate: string, exitDate: string | null, today: string): number {
  return Math.max(0, daysBetween(entryDate, exitDate ?? today));
}

/** Entry value = entry weight x buy price per kg ('Unit Economics'!B5). */
export function entryValue(weightKg: number, pricePerKg: number): number {
  return round2(weightKg * pricePerKg);
}

/**
 * Price actually received per kg of *live* weight.
 * Live basis: the expected sale price ('Assumptions'!B7).
 * Carcass basis: price per kg of carcass x dressing % x (1 - shrinkage %).
 */
export function effectivePricePerLiveKg(c: Pick<CycleSettings, "sale_price_per_kg" | "pricing_basis" | "dressing_pct" | "shrinkage_pct">): number {
  const price = num(c.sale_price_per_kg);
  if (c.pricing_basis === "carcass") {
    return price * num(c.dressing_pct) * (1 - num(c.shrinkage_pct));
  }
  return price;
}

/** 'Animal Register'!S: latest weight x expected KSh/kg. */
export function projectedSaleValue(weightKg: number, c: CycleSettings): number {
  return round2(weightKg * effectivePricePerLiveKg(c));
}

export interface Performance {
  latestWeight: number;
  latestDay: number | null;
  totalGain: number;
  /** null until the first weighing, like the blank cell in the spreadsheet */
  adg: number | null;
  daysElapsed: number | null;
  projectedSale: number;
}

/**
 * 'Animal Register'!P:S.
 * Latest weight = the right-most filled weighing (LOOKUP(9.99E+307, J:O)), or entry weight.
 * ADG = (latest weight - entry weight) / days elapsed, where days elapsed is the
 * day number of the latest weighing. When weighings are typed in order (as the
 * README asks) this is identical to the spreadsheet's COUNT(J:O) x 14.
 * Once an animal is sold with a final sale weight, that weight and the sale date
 * are used instead.
 */
export function animalPerformance(
  entry: { entry_weight: number; entry_date: string },
  weights: WeightEntry[],
  cycle: CycleSettings,
  sale?: { final_sale_weight: number | null; sale_date: string | null } | null,
): Performance {
  const entryW = num(entry.entry_weight);
  const sorted = [...weights].filter((w) => num(w.weight_kg) > 0).sort((a, b) => a.day_number - b.day_number);
  const last = sorted[sorted.length - 1];

  let latestWeight = last ? num(last.weight_kg) : entryW;
  let daysElapsed: number | null = last ? last.day_number : null;

  if (sale?.final_sale_weight && sale.sale_date) {
    latestWeight = num(sale.final_sale_weight);
    daysElapsed = Math.max(1, daysBetween(entry.entry_date, sale.sale_date));
  }

  const totalGain = round2(latestWeight - entryW);
  const adg = daysElapsed ? totalGain / daysElapsed : null;
  return {
    latestWeight,
    latestDay: last ? last.day_number : null,
    totalGain,
    adg,
    daysElapsed,
    projectedSale: projectedSaleValue(latestWeight, cycle),
  };
}

/**
 * Advance paid at entry. The spreadsheet only had Y/N (Y meant the whole entry
 * value was paid up front). The app also stores the amount. If "Paid at entry"
 * is Yes but no amount was typed, we assume the full entry value, like the sheet.
 */
export function advancePaid(a: { paid_at_entry: boolean; advance_amount: number | null; entry_value: number }): number {
  if (!a.paid_at_entry) return 0;
  const amt = num(a.advance_amount);
  return amt > 0 ? Math.min(amt, num(a.entry_value)) : num(a.entry_value);
}

export interface Waterfall {
  salePrice: number;
  entryValue: number;
  allocatedCosts: number;
  grossProfit: number;
  memberShare: number;
  asalvestShare: number;
  advance: number;
  entryRefund: number;
  totalPayout: number;
  /** Cash ASALvest keeps from the sale to repay the costs it spent on this animal. */
  costRecovery: number;
}

/**
 * Settlement waterfall ('Member Payouts'!H:K), as specified by ASALvest:
 * 1. Gross profit = sale price - entry value - allocated costs
 * 2. Profit > 0: member gets member %, ASALvest gets ASALvest %
 * 3. Profit <= 0: both shares are 0 (ASALvest waives its share)
 * 4. Total payout = (entry value - advance paid at entry) + member share
 */
export function settlementWaterfall(input: {
  salePrice: number;
  entryValue: number;
  allocatedCosts: number;
  advance: number;
  memberSharePct: number;
  asalvestSharePct: number;
}): Waterfall {
  const salePrice = num(input.salePrice);
  const ev = num(input.entryValue);
  const costs = num(input.allocatedCosts);
  const grossProfit = round2(salePrice - ev - costs);
  const memberShare = grossProfit > 0 ? round2(grossProfit * num(input.memberSharePct)) : 0;
  const asalvestShare = grossProfit > 0 ? round2(grossProfit * num(input.asalvestSharePct)) : 0;
  const advance = num(input.advance);
  const entryRefund = round2(ev - advance);
  const totalPayout = round2(entryRefund + memberShare);
  const costRecovery = round2(salePrice - ev - memberShare - asalvestShare);
  return { salePrice, entryValue: ev, allocatedCosts: costs, grossProfit, memberShare, asalvestShare, advance, entryRefund, totalPayout, costRecovery };
}

/** Per-head planning model ('Unit Economics' sheet). */
export function unitEconomics(c: CycleSettings) {
  const memberCapital = num(c.modelled_entry_weight) * num(c.entry_price_per_kg);
  const feedVet = num(c.budget_feed_vet_per_head);
  const fixedFees = num(c.budget_fixed_fees_per_head);
  const mortalityProvision = num(c.mortality_provision_pct) * memberCapital;
  const totalInvestment = memberCapital + feedVet + fixedFees + mortalityProvision;
  const finishedWeight = num(c.modelled_entry_weight) + num(c.target_adg) * num(c.length_days);
  const salePrice = finishedWeight * effectivePricePerLiveKg(c);
  const netProfit = salePrice - totalInvestment;
  const memberShare = Math.max(netProfit, 0) * num(c.member_share_pct);
  const asalvestShare = Math.max(netProfit, 0) * num(c.asalvest_share_pct);
  const roi = totalInvestment === 0 ? null : netProfit / totalInvestment;
  /** Budgeted cost of gain: feed & vet budget / planned kg gained */
  const plannedGain = num(c.target_adg) * num(c.length_days);
  const benchmarkCostOfGain = plannedGain > 0 ? feedVet / plannedGain : null;
  return { memberCapital, feedVet, fixedFees, mortalityProvision, totalInvestment, finishedWeight, salePrice, netProfit, memberShare, asalvestShare, roi, benchmarkCostOfGain };
}

/** 'Unit Economics'!B22:D24 sensitivity grid. */
export function sensitivityGrid(c: CycleSettings, adgs = [1.0, 1.2, 1.5], prices = [240, 255, 278]) {
  const ue = unitEconomics(c);
  return adgs.map((adg) => ({
    adg,
    values: prices.map((p) => (num(c.modelled_entry_weight) + adg * num(c.length_days)) * p - ue.totalInvestment),
  }));
}

// ---------------------------------------------------------------------------
// Herd building: combine raw database rows into one enriched row per animal.
// ---------------------------------------------------------------------------

export interface RawAnimal {
  id: string;
  tag_id: string;
  cycle_id: string;
  cooperative_id: string;
  member_id: string;
  breed: string;
  sex_class: string;
  entry_date: string;
  entry_weight: number;
  entry_price_per_kg: number;
  entry_value: number;
  paid_at_entry: boolean;
  advance_amount: number;
  status: Status;
  exit_date: string | null;
  photo_path?: string | null;
  notes?: string | null;
  takaful_policy_no?: string | null;
  insured_value?: number | null;
  coverage_status?: string | null;
  member?: { id: string; full_name: string; phone: string; national_id: string | null; gender: "Male" | "Female"; is_youth: boolean } | null;
  cooperative?: { id: string; name: string } | null;
}

export interface CostRow {
  cycle_id: string;
  cost_date: string;
  category: string;
  amount: number;
}

export interface HerdRow extends RawAnimal {
  cycle: CycleSettings;
  weights: Record<number, number>;
  perf: Performance;
  daysOnFeed: number;
  allocatedCosts: number;
  advance: number;
  payout: PayoutRecord | null;
  /** Present once a sale price has been entered. */
  waterfall: Waterfall | null;
  claimPayout: number;
}

export interface CycleCostBasis {
  totalCosts: number;
  eligibleHeads: number;
  eligibleAnimalDays: number;
}

/**
 * Cost per head. The spreadsheet divided total costs by all animals registered.
 * ASALvest's spec divides by Active + Sold animals (so a death's share of costs
 * is carried by the surviving herd), with an option to allocate by days on feed.
 */
export function costBasis(cycleId: string, animals: RawAnimal[], costs: CostRow[], today: string): CycleCostBasis {
  const elig = animals.filter((a) => a.cycle_id === cycleId && (a.status === "Active" || a.status === "Sold"));
  return {
    totalCosts: round2(costs.filter((c) => c.cycle_id === cycleId).reduce((s, c) => s + num(c.amount), 0)),
    eligibleHeads: elig.length,
    eligibleAnimalDays: elig.reduce((s, a) => s + daysOnFeed(a.entry_date, a.exit_date, today), 0),
  };
}

export function allocateCost(a: RawAnimal, basis: CycleCostBasis, method: CycleSettings["cost_allocation_method"], today: string): number {
  if (a.status === "Died") return 0;
  if (method === "animal_days") {
    return basis.eligibleAnimalDays > 0
      ? round2((basis.totalCosts * daysOnFeed(a.entry_date, a.exit_date, today)) / basis.eligibleAnimalDays)
      : 0;
  }
  return basis.eligibleHeads > 0 ? round2(basis.totalCosts / basis.eligibleHeads) : 0;
}

export function buildHerd(args: {
  cycles: CycleSettings[];
  animals: RawAnimal[];
  weights: (WeightEntry & { animal_id: string })[];
  payouts: (PayoutRecord & { animal_id: string })[];
  costs: CostRow[];
  claims?: { animal_id: string; claim_payout: number }[];
  today: string;
}): { rows: HerdRow[]; basis: Record<string, CycleCostBasis> } {
  const cycleById = new Map(args.cycles.map((c) => [c.id, c]));
  const basis: Record<string, CycleCostBasis> = {};
  for (const c of args.cycles) basis[c.id] = costBasis(c.id, args.animals, args.costs, args.today);

  const weightsBy = new Map<string, WeightEntry[]>();
  for (const w of args.weights) {
    const list = weightsBy.get(w.animal_id) ?? [];
    list.push({ day_number: w.day_number, weight_kg: num(w.weight_kg) });
    weightsBy.set(w.animal_id, list);
  }
  const payoutBy = new Map(args.payouts.map((p) => [p.animal_id, p]));
  const claimsBy = new Map<string, number>();
  for (const c of args.claims ?? []) claimsBy.set(c.animal_id, (claimsBy.get(c.animal_id) ?? 0) + num(c.claim_payout));

  const rows: HerdRow[] = [];
  for (const a of args.animals) {
    const cycle = cycleById.get(a.cycle_id);
    if (!cycle) continue;
    const ws = weightsBy.get(a.id) ?? [];
    const payout = payoutBy.get(a.id) ?? null;
    const perf = animalPerformance(a, ws, cycle, a.status === "Sold" ? payout : null);
    const advance = advancePaid(a);
    const liveAllocated = allocateCost(a, basis[a.cycle_id], cycle.cost_allocation_method, args.today);
    const allocatedCosts = payout?.is_paid && payout.allocated_costs_snapshot != null ? num(payout.allocated_costs_snapshot) : liveAllocated;
    const waterfall =
      payout?.sale_price != null
        ? settlementWaterfall({
            salePrice: num(payout.sale_price),
            entryValue: num(a.entry_value),
            allocatedCosts,
            advance,
            memberSharePct: num(cycle.member_share_pct),
            asalvestSharePct: num(cycle.asalvest_share_pct),
          })
        : null;
    rows.push({
      ...a,
      cycle,
      weights: Object.fromEntries(ws.map((w) => [w.day_number, w.weight_kg])),
      perf,
      daysOnFeed: daysOnFeed(a.entry_date, a.exit_date, args.today),
      allocatedCosts,
      advance,
      payout,
      waterfall,
      claimPayout: claimsBy.get(a.id) ?? 0,
    });
  }
  rows.sort((x, y) => x.tag_id.localeCompare(y.tag_id, undefined, { numeric: true }));
  return { rows, basis };
}

// ---------------------------------------------------------------------------
// Dashboard KPIs ('Cycle Dashboard' sheet)
// ---------------------------------------------------------------------------

export function herdKpis(rows: HerdRow[], costs: CostRow[]) {
  const registered = rows.length; // B4
  const active = rows.filter((r) => r.status === "Active").length; // B5
  const sold = rows.filter((r) => r.status === "Sold").length; // B6
  const died = rows.filter((r) => r.status === "Died").length; // B7
  const mortalityRate = registered === 0 ? null : died / registered; // B8

  // B10: AVERAGEIF(ADG, ">0")
  const adgs = rows.map((r) => r.perf.adg).filter((x): x is number => x != null && x > 0);
  const herdAdg = adgs.length ? adgs.reduce((s, x) => s + x, 0) / adgs.length : null;
  const targetAdgs = [...new Set(rows.map((r) => num(r.cycle.target_adg)))];
  const targetAdg = targetAdgs.length === 1 ? targetAdgs[0] : targetAdgs.length ? targetAdgs.reduce((s, x) => s + x, 0) / targetAdgs.length : null;

  const totalEntryValue = rows.reduce((s, r) => s + num(r.entry_value), 0); // B12
  const totalCosts = costs.reduce((s, c) => s + num(c.amount), 0); // B13
  const eligible = rows.filter((r) => r.status !== "Died");
  const costPerHead = eligible.length ? totalCosts / eligible.length : null; // B14 (Active + Sold)

  const kgGained = eligible.reduce((s, r) => s + Math.max(0, r.perf.totalGain), 0);
  const costOfGain = kgGained > 0 ? totalCosts / kgGained : null;

  // B15: projected value of the live herd (latest weight x expected price)
  const projectedHerdValue = rows.filter((r) => r.status === "Active").reduce((s, r) => s + r.perf.projectedSale, 0);
  // B17: actual sales received
  const actualSales = rows.reduce((s, r) => s + (r.status === "Sold" && r.payout?.sale_price != null ? num(r.payout.sale_price) : 0), 0);
  const claimsReceived = rows.reduce((s, r) => s + r.claimPayout, 0);
  // B16 (+ realized): (projected active + actual sales + Takaful claims) - entry value - costs
  const netProfit = projectedHerdValue + actualSales + claimsReceived - totalEntryValue - totalCosts;
  // B18: profit on sold animals
  const realizedProfit = rows.reduce((s, r) => s + (r.waterfall ? r.waterfall.grossProfit : 0), 0);
  // B19: SUMIF(Paid = Y, total payout)
  const paidToMembers = rows.reduce((s, r) => s + (r.payout?.is_paid && r.waterfall ? r.waterfall.totalPayout : 0), 0);

  return {
    registered, active, sold, died, mortalityRate, mortalityAlert: mortalityRate != null && mortalityRate > MORTALITY_ALERT_RATE,
    herdAdg, targetAdg, kgGained, costOfGain,
    totalEntryValue, totalCosts, costPerHead, projectedHerdValue, actualSales, claimsReceived, netProfit, realizedProfit, paidToMembers,
  };
}
