import { describe, expect, it } from "vitest";
import {
  animalPerformance, settlementWaterfall, unitEconomics, sensitivityGrid, advancePaid,
  buildHerd, herdKpis, effectivePricePerLiveKg, type CycleSettings, type RawAnimal,
} from "@/lib/calc";

// Values from the yellow cells of ASALvest_Cycle_Tracker.xlsx ('Assumptions' sheet)
const cycle: CycleSettings = {
  id: "c1", name: "Cycle 1", start_date: "2026-09-01", length_days: 90, planned_head_count: 50,
  target_adg: 1.5, entry_price_per_kg: 200, sale_price_per_kg: 278, pricing_basis: "live",
  dressing_pct: 0.55, shrinkage_pct: 0.03, member_share_pct: 0.7, asalvest_share_pct: 0.3,
  mortality_provision_pct: 0.02, cost_allocation_method: "per_head",
  modelled_entry_weight: 300, budget_feed_vet_per_head: 24750, budget_fixed_fees_per_head: 12800,
};

describe("Animal Register formulas (row 2, tag G-001)", () => {
  const perf = animalPerformance(
    { entry_weight: 300, entry_date: "2026-09-01" },
    [{ day_number: 14, weight_kg: 321 }, { day_number: 28, weight_kg: 342 }, { day_number: 42, weight_kg: 363 }],
    cycle,
  );
  it("latest weight = right-most weighing (P2)", () => expect(perf.latestWeight).toBe(363));
  it("total gain (Q2)", () => expect(perf.totalGain).toBe(63));
  it("ADG = gain / (count x 14) (R2)", () => expect(perf.adg).toBeCloseTo(1.5, 10));
  it("projected sale value = latest x 278 (S2)", () => expect(perf.projectedSale).toBe(100914));
  it("no weighings -> entry weight, blank ADG", () => {
    const p = animalPerformance({ entry_weight: 300, entry_date: "2026-09-01" }, [], cycle);
    expect(p.latestWeight).toBe(300);
    expect(p.adg).toBeNull();
  });
});

describe("Unit Economics sheet", () => {
  const ue = unitEconomics(cycle);
  it("B5 member capital", () => expect(ue.memberCapital).toBe(60000));
  it("B8 mortality provision", () => expect(ue.mortalityProvision).toBe(1200));
  it("B9 total investment", () => expect(ue.totalInvestment).toBe(98750));
  it("B10 finished weight", () => expect(ue.finishedWeight).toBe(435));
  it("B11 sale price", () => expect(ue.salePrice).toBe(120930));
  it("B12 net profit", () => expect(ue.netProfit).toBe(22180));
  it("B13 member share", () => expect(ue.memberShare).toBeCloseTo(15526, 6));
  it("B14 ASALvest share", () => expect(ue.asalvestShare).toBeCloseTo(6654, 6));
  it("B15 ROI", () => expect(ue.roi!).toBeCloseTo(22180 / 98750, 10));
  it("sensitivity grid B22 (1.0 kg/day @ 240)", () => {
    expect(sensitivityGrid(cycle)[0].values[0]).toBe((300 + 90) * 240 - 98750);
  });
});

describe("Member Payouts waterfall", () => {
  it("profit case: 70/30 split, advance not paid (K = C + I)", () => {
    const w = settlementWaterfall({ salePrice: 120930, entryValue: 60000, allocatedCosts: 37550, advance: 0, memberSharePct: 0.7, asalvestSharePct: 0.3 });
    expect(w.grossProfit).toBe(23380);
    expect(w.memberShare).toBe(16366);
    expect(w.asalvestShare).toBe(7014);
    expect(w.totalPayout).toBe(60000 + 16366);
    expect(w.costRecovery).toBe(37550);
  });
  it("paid in full at entry (Y): payout = member share only, like the sheet", () => {
    const adv = advancePaid({ paid_at_entry: true, advance_amount: 0, entry_value: 60000 });
    const w = settlementWaterfall({ salePrice: 120930, entryValue: 60000, allocatedCosts: 37550, advance: adv, memberSharePct: 0.7, asalvestSharePct: 0.3 });
    expect(w.totalPayout).toBe(16366);
  });
  it("partial advance is deducted", () => {
    const w = settlementWaterfall({ salePrice: 120930, entryValue: 60000, allocatedCosts: 37550, advance: 20000, memberSharePct: 0.7, asalvestSharePct: 0.3 });
    expect(w.totalPayout).toBe(40000 + 16366);
  });
  it("loss case: both shares 0, member still gets entry value back", () => {
    const w = settlementWaterfall({ salePrice: 90000, entryValue: 64000, allocatedCosts: 37000, advance: 0, memberSharePct: 0.7, asalvestSharePct: 0.3 });
    expect(w.grossProfit).toBe(-11000);
    expect(w.memberShare).toBe(0);
    expect(w.asalvestShare).toBe(0);
    expect(w.totalPayout).toBe(64000);
    expect(w.costRecovery).toBe(26000);
  });
});

describe("Carcass pricing", () => {
  it("price x dressing x (1 - shrink)", () => {
    expect(effectivePricePerLiveKg({ ...cycle, pricing_basis: "carcass", sale_price_per_kg: 500 })).toBeCloseTo(500 * 0.55 * 0.97, 10);
  });
});

describe("Herd + dashboard", () => {
  const base = { cycle_id: "c1", cooperative_id: "k", member_id: "m", breed: "Somali Boran", sex_class: "Bull", entry_price_per_kg: 200, paid_at_entry: false, advance_amount: 0, exit_date: null };
  const animals: RawAnimal[] = [
    { ...base, id: "a1", tag_id: "G-001", entry_date: "2026-09-01", entry_weight: 300, entry_value: 60000, status: "Active" },
    { ...base, id: "a2", tag_id: "G-002", entry_date: "2026-09-01", entry_weight: 300, entry_value: 60000, status: "Sold", exit_date: "2026-11-30" },
    { ...base, id: "a3", tag_id: "G-003", entry_date: "2026-09-01", entry_weight: 300, entry_value: 60000, status: "Died", exit_date: "2026-10-01" },
  ];
  const { rows, basis } = buildHerd({
    cycles: [cycle], animals,
    weights: [{ animal_id: "a1", day_number: 14, weight_kg: 321 }],
    payouts: [{ animal_id: "a2", sale_date: "2026-11-30", final_sale_weight: 435, sale_price: 120000, mpesa_ref: "X", is_paid: true, allocated_costs_snapshot: null }],
    costs: [{ cycle_id: "c1", cost_date: "2026-09-05", category: "Feed & Fodder", amount: 60000 }],
    today: "2026-12-13",
  });
  it("cost per head over Active + Sold", () => {
    expect(basis.c1.eligibleHeads).toBe(2);
    expect(rows.find((r) => r.tag_id === "G-001")!.allocatedCosts).toBe(30000);
    expect(rows.find((r) => r.tag_id === "G-003")!.allocatedCosts).toBe(0);
  });
  it("KPIs", () => {
    const k = herdKpis(rows, [{ cycle_id: "c1", cost_date: "2026-09-05", category: "Feed & Fodder", amount: 60000 }]);
    expect(k.registered).toBe(3);
    expect(k.mortalityRate).toBeCloseTo(1 / 3);
    expect(k.mortalityAlert).toBe(true);
    expect(k.totalEntryValue).toBe(180000);
    expect(k.realizedProfit).toBe(120000 - 60000 - 30000);
    expect(k.paidToMembers).toBe(60000 + 21000);
  });
});
