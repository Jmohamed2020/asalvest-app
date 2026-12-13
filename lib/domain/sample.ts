/**
 * Garissa sample data for the sandbox ("Load Dummy Data").
 * Dates are relative to today, so the sample always looks current.
 * It is built by running the same commands the app uses, so every number
 * (costs, settlements) is produced by the real formulas.
 */
import type { Dataset } from "./types";
import { emptyDataset, weighDays } from "./types";
import { addDays, daysBetween } from "./compute";
import { runCommand, type Command, type Ctx } from "./commands";

function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

export function sampleDataset(today: string): Dataset {
  let n = 0;
  const rand = seeded(7);
  const ctx: Ctx = { today, now: `${today}T06:00:00.000Z`, newId: () => `s-${(++n).toString().padStart(4, "0")}`, rand };
  let ds = emptyDataset();
  const run = (cmd: Command, at: string = today) => {
    const r = runCommand(ds, cmd, { ...ctx, today: at > today ? today : at });
    ds = r.ds;
    return r;
  };

  const d91 = addDays(today, -91);
  const d64 = addDays(today, -64);
  const d33 = addDays(today, -33);

  // 1. Abdi Hassan – livestock keeper, 2 Somali Boran, 90-day stay
  run({ type: "registerBatch", input: {
    full_name: "Abdi Hassan", national_id: "28411093", phone: "0722 418 230", town: "Garissa Town", county: "Garissa",
    coop_name: "Garissa Livestock Marketing Co-op", categories: ["Livestock Keeper"], breed: "Somali Boran", stay_days: 90, entry_date: d91,
    animals: [
      { tag: "G-001", entry_weight: 240, entry_value: 33600, takaful_status: "Active", advance_paid: true },
      { tag: "G-002", entry_weight: 226, entry_value: 31640, takaful_status: "Active", advance_paid: false },
    ] } }, d91);

  // 2. Halima Abdullahi – youth & women, 2 Orma Boran, 120-day stay
  run({ type: "registerBatch", input: {
    full_name: "Halima Abdullahi", national_id: "33920517", phone: "0711 902 664", town: "Dadaab", county: "Garissa",
    coop_name: "Dadaab Women Pastoralists Co-op", categories: ["Youth", "Women"], breed: "Orma Boran", stay_days: 120, entry_date: d64,
    animals: [
      { tag: "G-003", entry_weight: 205, entry_value: 28700, takaful_status: "Active", advance_paid: true },
      { tag: "G-004", entry_weight: 212, entry_value: 29680, takaful_status: "Inactive", advance_paid: false },
    ] } }, d64);

  // 3. Mohamed Noor – youth livestock trader, two batches
  run({ type: "registerBatch", input: {
    full_name: "Mohamed Noor", national_id: "35118842", phone: "0733 556 019", town: "Masalani", county: "Garissa",
    coop_name: "Ijara Livestock Traders Co-op", categories: ["Youth", "Livestock Trader"], breed: "Somali Boran", stay_days: 90, entry_date: d91,
    animals: [{ tag: "G-005", entry_weight: 258, entry_value: 36120, takaful_status: "Active", advance_paid: false }] } }, d91);
  run({ type: "registerBatch", input: {
    member_id: ds.members[2].id, full_name: "Mohamed Noor", national_id: "35118842", phone: "0733 556 019", town: "Masalani", county: "Garissa",
    coop_name: "Ijara Livestock Traders Co-op", categories: ["Youth", "Livestock Trader"], breed: "Somali Boran", stay_days: 90, entry_date: d33,
    animals: [{ tag: "G-006", entry_weight: 232, entry_value: 32480, takaful_status: "Active", advance_paid: true }] } }, d33);

  const byTag = (t: string) => ds.animals.find((a) => a.tag === t)!;

  // Extra (ad-hoc) expenses
  run({ type: "addExpense", input: { expense_date: addDays(today, -50), category: "Water", description: "Borehole pump repair", amount: 3000, source: "Outside Cash", allocation: "shared", ref: "QJH4K2L9PA" } });
  run({ type: "addExpense", input: { expense_date: addDays(today, -40), category: "Vaccines & Vet", description: "Foot-rot treatment", amount: 1200, source: "Outside Cash", allocation: "individual", animal_id: byTag("G-003").id } });
  run({ type: "addExpense", input: { expense_date: addDays(today, -20), category: "Feed", description: "Hay top-up during dry spell", amount: 4500, source: "Outside Cash", allocation: "shared", ref: "QJR7M1X3TB" } });

  // Weights every 14 days (about 0.9–1.0 kg/day), verified except the newest
  const adg: Record<string, number> = { "G-001": 0.98, "G-002": 0.91, "G-003": 0.95, "G-004": 0.87, "G-005": 1.02, "G-006": 0.93 };
  for (const a of ds.animals) {
    const days = daysBetween(a.entry_date, today);
    const due = weighDays(a.stay_days).filter((d) => d <= Math.min(days, 90));
    due.forEach((d, i) => {
      const w = Math.round((a.entry_weight + adg[a.tag] * d + (rand() - 0.5) * 3) * 2) / 2;
      run({ type: "saveWeight", animal_id: a.id, day: d, weight_kg: w, verified: i < due.length - 1 || days > 90 });
    });
    // vaccines that are due, done on the due day
    for (const v of ds.settings[0].vaccine_schedule) {
      if (v.day <= days) run({ type: "setCare", animal_id: a.id, kind: "vaccine", item: v.key, done: true, done_on: addDays(a.entry_date, v.day) });
    }
    // monthly dip / spray
    for (let m = 1; (m - 1) * 30 <= Math.min(days, a.stay_days - 1); m++) {
      if (a.tag === "G-006" && m === 2) continue; // left open so the overdue flag is visible
      run({ type: "setCare", animal_id: a.id, kind: "dip", item: String(m), done: true, done_on: addDays(a.entry_date, (m - 1) * 30 + 2) });
    }
  }

  // Daily feeding log since the first animal arrived (one missed day, a few notes)
  for (let d = d91; d <= today; d = addDays(d, 1)) {
    const back = daysBetween(d, today);
    const missed = back === 12;
    const notes = missed ? "Fodder truck late – fed hay only in the evening" : back === 20 ? "Hay top-up delivered" : back === 0 ? "Morning feed done" : null;
    run({ type: "setFeed", log_date: d, done: !missed, notes });
  }

  // Sales at day 90 for G-001 and G-005
  const sale = (tag: string, weight: number, ref: string) => {
    const a = byTag(tag);
    const date = addDays(a.entry_date, 90);
    run({ type: "settleSale", input: { animal_id: a.id, sell_price: Math.round(weight * 238), sale_weight: weight, mpesa_ref: ref, sale_date: date } }, date);
  };
  sale("G-001", 329, "QKD2H7Y8ZC");
  sale("G-005", 350, "QKD5N3W1RE");

  // A couple of messages already sent
  const m0 = ds.members[0];
  run({ type: "logMessages", entries: [
    { member_id: m0.id, animal_id: byTag("G-001").id, channel: "sms", template: "Sale settled", recipient_phone: "+254722418230",
      body: "Dear Abdi Hassan, G-001 has been sold and settled. Payment has been sent by M-Pesa (ref QKD2H7Y8ZC). Thank you – ASALvest", status: "Simulated", error: null },
    { member_id: ds.members[1].id, animal_id: byTag("G-003").id, channel: "sms", template: "Weight update", recipient_phone: "+254711902664",
      body: "Dear Halima Abdullahi, G-003 now weighs 262 kg (+57 kg). Your PIN: " + ds.members[1].pin + " – ASALvest", status: "Simulated", error: null },
  ] });
  return ds;
}
