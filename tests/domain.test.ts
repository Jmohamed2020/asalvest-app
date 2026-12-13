import { describe, expect, it } from "vitest";
import { emptyDataset, type Dataset } from "@/lib/domain/types";
import { runCommand, CommandError, type Command } from "@/lib/domain/commands";
import { addDays, costsByAnimal, estimatedExitWeight, herd, maxAdvance, settle, valuePerKg } from "@/lib/domain/compute";
import { sampleDataset } from "@/lib/domain/sample";
import { findMemberForLogin, memberView } from "@/lib/domain/member-view";
import { mergeMessage } from "@/ui/admin/crm";

const TODAY = "2026-12-13";
let n = 0;
const ctx = (today = TODAY) => ({ today, now: `${today}T08:00:00.000Z`, newId: () => `t${++n}`, rand: () => 0.42 });
const apply = (ds: Dataset, cmd: Command, today = TODAY) => runCommand(ds, cmd, ctx(today));

function batch(ds: Dataset, tags: string[], entry: string, extra: Partial<{ stay: number; phone: string; advance: boolean }> = {}) {
  return apply(ds, { type: "registerBatch", input: {
    full_name: "Test Owner", phone: extra.phone ?? "0722000111", categories: ["Youth"], breed: "Somali Boran", stay_days: extra.stay ?? 90, entry_date: entry,
    animals: tags.map((tag) => ({ tag, entry_weight: 200, entry_value: 28000, takaful_status: "Active" as const, advance_paid: !!extra.advance })),
  } });
}

describe("intake formulas", () => {
  it("value per kg and estimated exit weight", () => {
    expect(valuePerKg(28000, 200)).toBe(140);
    expect(estimatedExitWeight(200, 90, 0.9)).toBe(281);
    expect(estimatedExitWeight(200, 120, 0.9)).toBe(308);
  });
  it("advance is capped at 50% of entry value", () => {
    expect(maxAdvance(33600, 0.5)).toBe(16800);
    const r = batch(emptyDataset(), ["A-1"], addDays(TODAY, -10), { advance: true });
    expect(r.ds.animals[0].advance_amount).toBe(14000);
    expect(r.data?.pin).toMatch(/^\d{4}$/);
  });
  it("rejects duplicate tags, empty batches and more than 20 animals", () => {
    const one = batch(emptyDataset(), ["A-1"], TODAY).ds;
    expect(() => batch(one, ["a-1"], TODAY)).toThrow(CommandError);
    expect(() => batch(emptyDataset(), ["B", "B"], TODAY)).toThrow(/twice/);
    expect(() => batch(emptyDataset(), [], TODAY)).toThrow(/between 1 and 20/);
    expect(() => batch(emptyDataset(), Array.from({ length: 21 }, (_, i) => `T${i}`), TODAY)).toThrow(/between 1 and 20/);
  });
  it("reuses the member (and PIN) when the same phone brings a second batch", () => {
    const a = batch(emptyDataset(), ["A-1"], TODAY);
    const b = batch(a.ds, ["A-2"], TODAY, { phone: "+254 722 000 111" });
    expect(b.ds.members).toHaveLength(1);
    expect(b.data?.pin).toBe(a.data?.pin);
  });
});

describe("feedlot cost accrual", () => {
  it("baseline schedule = KSh 300 per head per day (27,000 for 90 days)", () => {
    const ds = batch(emptyDataset(), ["A-1"], addDays(TODAY, -90)).ds;
    expect(costsByAnimal(ds, TODAY).get(ds.animals[0].id)!.total).toBe(27000);
  });
  it("shared items are split across the animals on feed each day", () => {
    let ds = batch(emptyDataset(), ["A-1", "A-2"], addDays(TODAY, -10)).ds;
    ds = apply(ds, { type: "updateCostItem", id: "cost-4", patch: { allocation: "shared" } }).ds; // 35/day for the herd
    const c = costsByAnimal(ds, TODAY);
    // individual items 265/day x 10 + shared 35/2 x 10
    expect(c.get(ds.animals[0].id)!.total).toBe(2650 + 175);
  });
  it("raising a rate lowers the estimated payout", () => {
    const ds = batch(emptyDataset(), ["A-1"], addDays(TODAY, -30)).ds;
    const before = herd(ds, TODAY)[0].settlement!.netPayout;
    const after = herd(apply(ds, { type: "updateCostItem", id: "cost-1", patch: { rate_per_day: 172 } }).ds, TODAY)[0].settlement!.netPayout;
    expect(after).toBeLessThan(before);
  });
  it("shared extra expenses split between animals on feed that date; individual ones go to one animal", () => {
    let ds = batch(emptyDataset(), ["A-1", "A-2"], addDays(TODAY, -5)).ds;
    ds = apply(ds, { type: "addExpense", input: { expense_date: addDays(TODAY, -1), category: "Water", description: "Pump", amount: 1000, source: "Outside Cash", allocation: "shared" } }).ds;
    ds = apply(ds, { type: "addExpense", input: { expense_date: addDays(TODAY, -1), category: "Vet", description: "Vet", amount: 500, source: "Outside Cash", allocation: "individual", animal_id: ds.animals[1].id } }).ds;
    const c = costsByAnimal(ds, TODAY);
    expect(c.get(ds.animals[0].id)!.total).toBe(1500 + 500);
    expect(c.get(ds.animals[1].id)!.total).toBe(1500 + 500 + 500);
  });
});

describe("70/30 settlement", () => {
  it("profit, member share, net payout and what-if", () => {
    const s = settle(77588, 33600, 28350, 16800, 0.7);
    expect(s.profit).toBe(15638);
    expect(s.profitPct).toBeCloseTo(15638 / 61950);
    expect(s.memberShare).toBeCloseTo(10946.6);
    expect(s.asalvestShare).toBeCloseTo(4691.4);
    expect(s.netPayout).toBeCloseTo(33600 - 16800 + 10946.6);
    expect(s.whatIf.withAsalvest).toBeCloseTo(33600 + 10946.6);
    expect(s.whatIf.gain).toBeCloseTo(10946.6);
  });
  it("on a loss ASALvest takes 0 and the member still gets the entry value", () => {
    const s = settle(50000, 33600, 27000, 0, 0.7);
    expect(s.profit).toBe(-10600);
    expect(s.asalvestShare).toBe(0);
    expect(s.memberShare).toBe(0);
    expect(s.netPayout).toBe(33600);
  });
  it("sale freezes the feedlot cost, and later costs do not change it", () => {
    let ds = batch(emptyDataset(), ["A-1", "A-2"], addDays(TODAY, -90)).ds;
    ds = apply(ds, { type: "settleSale", input: { animal_id: ds.animals[0].id, sell_price: 70000, sale_date: TODAY, mpesa_ref: "qkd1" } }).ds;
    expect(ds.sales[0].feedlot_expense).toBe(27000);
    expect(ds.sales[0].mpesa_ref).toBe("QKD1");
    const later = apply(ds, { type: "updateCostItem", id: "cost-1", patch: { rate_per_day: 500 } }).ds;
    expect(herd(later, TODAY).find((r) => r.animal.tag === "A-1")!.settlement!.feedlotExpense).toBe(27000);
    expect(() => apply(later, { type: "settleSale", input: { animal_id: ds.animals[0].id, sell_price: 1, sale_date: TODAY } })).toThrow(/not active/);
  });
});

describe("sample data, member login and SMS", () => {
  const ds = sampleDataset(TODAY);
  it("has 3 members and 6 animals, 2 sold", () => {
    expect(ds.members).toHaveLength(3);
    expect(ds.animals).toHaveLength(6);
    expect(ds.animals.filter((a) => a.status === "Sold").map((a) => a.tag)).toEqual(["G-001", "G-005"]);
    // 90 days x 300 + shares of two shared expenses
    expect(ds.sales.find((s) => s.animal_id === ds.animals[0].id)!.feedlot_expense).toBe(28350);
  });
  it("logs in with phone + tag or phone + PIN, and shows only that member's animals", () => {
    const halima = ds.members[1];
    expect(findMemberForLogin(ds, "+254711902664", "g-003")).toBe(halima.id);
    expect(findMemberForLogin(ds, "0711 902 664", halima.pin)).toBe(halima.id);
    expect(findMemberForLogin(ds, "0711 902 664", "G-001")).toBeNull();
    expect(findMemberForLogin(ds, "0711 902 664", "0000")).toBeNull();
    expect(memberView(ds, halima.id, TODAY)!.animals.map((a) => a.tag)).toEqual(["G-003", "G-004"]);
  });
  it("fills merge tags", () => {
    const row = herd(ds, TODAY).find((r) => r.animal.tag === "G-003")!;
    const msg = mergeMessage("{name} {tag} {weight} {gain} {est_payout} {pin}", row);
    expect(msg).toContain("Halima Abdullahi G-003");
    expect(msg).toContain(ds.members[1].pin);
    expect(msg).toMatch(/KSh [\d,]+/);
  });
  it("clear all starts blank with the baseline schedule", () => {
    const blank = apply(ds, { type: "clearAll" }).ds;
    expect(blank.members).toHaveLength(0);
    expect(blank.cost_items.reduce((s, c) => s + c.rate_per_day, 0)).toBe(300);
  });
});
