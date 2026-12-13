/**
 * Pre-loaded demo data: "Cycle 1 — Garissa Pilot".
 * Dates are set relative to today, so the demo always looks like a cycle
 * that is about to finish (day 89 of 90).
 */
import { addDays, nairobiToday, WEIGH_DAYS } from "@/lib/calc";
import type { DemoDB } from "./store";

let n = 0;
export const uid = (prefix = "id") => `${prefix}-${Date.now().toString(36)}-${(n++).toString(36)}-${Math.random().toString(36).slice(2, 7)}`;

export function makeDemoData(): DemoDB {
  const today = nairobiToday();
  const start = addDays(today, -89);
  const d = (days: number) => addDays(start, days);
  const ts = (days: number, hour = 9) => `${d(days)}T${String(hour).padStart(2, "0")}:00:00+03:00`;

  const coopA = "coop-a";
  const coopB = "coop-b";
  const cycle = "cycle-1";

  const members = [
    { id: "m-abdi", cooperative_id: coopA, full_name: "Abdi Hassan", phone: "0722 000 000", national_id: "23456781", gender: "Male" as const, is_youth: false },
    { id: "m-halima", cooperative_id: coopA, full_name: "Halima Abdullahi", phone: "0711 234 567", national_id: "34567812", gender: "Female" as const, is_youth: true },
    { id: "m-amina", cooperative_id: coopA, full_name: "Amina Ibrahim", phone: "0745 678 901", national_id: "35678123", gender: "Female" as const, is_youth: true },
    { id: "m-fatuma", cooperative_id: coopB, full_name: "Fatuma Ali", phone: "0722 345 678", national_id: "21234567", gender: "Female" as const, is_youth: false },
    { id: "m-hussein", cooperative_id: coopB, full_name: "Hussein Omar", phone: "0733 456 789", national_id: "22345678", gender: "Male" as const, is_youth: false },
    { id: "m-mohamed", cooperative_id: coopB, full_name: "Mohamed Noor", phone: "0790 567 890", national_id: "36789012", gender: "Male" as const, is_youth: true },
  ];

  type Seed = { tag: string; member: string; breed: string; sex: string; kg: number; adv?: number; status?: "Active" | "Sold" | "Died"; exit?: number; weights: number[]; notes?: string; cover?: string };
  const list: Seed[] = [
    { tag: "G-001", member: "m-abdi", breed: "Somali Boran", sex: "Steer", kg: 280, status: "Sold", exit: 86, weights: [294, 307, 321, 334, 348, 361] },
    { tag: "G-002", member: "m-halima", breed: "Orma Boran", sex: "Heifer", kg: 250, adv: 10000, status: "Sold", exit: 86, weights: [263, 276, 289, 302, 315, 328] },
    { tag: "G-003", member: "m-fatuma", breed: "Somali Boran", sex: "Cull Cow", kg: 310, weights: [322, 334, 345, 357, 368, 379], notes: "Ready for sale – buyer visit booked" },
    { tag: "G-004", member: "m-hussein", breed: "Surqo", sex: "Bull", kg: 290, status: "Died", exit: 35, weights: [301, 312], cover: "Settled" },
    { tag: "G-005", member: "m-mohamed", breed: "Orma Boran", sex: "Bull", kg: 270, weights: [284, 298, 311, 325, 339, 352] },
    { tag: "G-006", member: "m-amina", breed: "Surqo", sex: "Steer", kg: 260, weights: [272, 284, 297, 309, 320, 332], notes: "Slower gainer after tick fever in week 3" },
  ];

  const memberCoop = new Map(members.map((m) => [m.id, m.cooperative_id]));
  const animals = list.map((a) => ({
    id: `a-${a.tag}`,
    tag_id: a.tag,
    member_id: a.member,
    cooperative_id: memberCoop.get(a.member)!,
    cycle_id: cycle,
    breed: a.breed,
    sex_class: a.sex,
    entry_date: start,
    entry_weight: a.kg,
    entry_price_per_kg: 140,
    entry_value: a.kg * 140,
    paid_at_entry: a.adv != null,
    advance_amount: a.adv ?? 0,
    photo_path: null,
    notes: a.notes ?? null,
    status: a.status ?? ("Active" as const),
    exit_date: a.exit != null ? d(a.exit) : null,
    takaful_policy_no: `TKF-GP-${a.tag.slice(2)}`,
    insured_value: a.kg * 140,
    coverage_status: a.cover ?? "Active",
    created_at: ts(0),
  }));

  const weight_logs = list.flatMap((a) =>
    a.weights.map((kg, i) => ({ id: `w-${a.tag}-${WEIGH_DAYS[i]}`, animal_id: `a-${a.tag}`, day_number: WEIGH_DAYS[i], weight_kg: kg, weighed_on: d(WEIGH_DAYS[i]) })),
  );

  const blank = { description: null, vet_name: null, cost: 0, incident_cause: null, claim_payout: 0 };
  const health_insurance_logs = [
    ...list.flatMap((a) => [
      { ...blank, id: `h-${a.tag}-v`, animal_id: `a-${a.tag}`, log_type: "Vaccination", event_date: start, description: "FMD + Lumpy Skin Disease vaccines at entry", vet_name: "Dr. Ahmed Farah", cost: 350 },
      { ...blank, id: `h-${a.tag}-d`, animal_id: `a-${a.tag}`, log_type: "Deworming", event_date: start, description: "Albendazole drench", vet_name: "Dr. Ahmed Farah", cost: 150 },
    ]),
    { ...blank, id: "h-G-006-i", animal_id: "a-G-006", log_type: "Illness", event_date: d(20), description: "Fever and swollen lymph nodes – suspected East Coast Fever", vet_name: "Dr. Ahmed Farah" },
    { ...blank, id: "h-G-006-t", animal_id: "a-G-006", log_type: "Treatment", event_date: d(20), description: "Buparvaquone injection + acaricide spray", vet_name: "Dr. Ahmed Farah", cost: 2400 },
    { ...blank, id: "h-G-004-i", animal_id: "a-G-004", log_type: "Illness", event_date: d(32), description: "Bloat and laboured breathing", vet_name: "Dr. Ahmed Farah", cost: 1500 },
    { ...blank, id: "h-G-004-m", animal_id: "a-G-004", log_type: "Mortality", event_date: d(35), description: "Died in pen 2", incident_cause: "Pneumonia (post-mortem confirmed)" },
    { ...blank, id: "h-G-004-c", animal_id: "a-G-004", log_type: "Takaful Claim", event_date: d(52), description: "Claim TKF-C-0107 settled", incident_cause: "Mortality – pneumonia", claim_payout: 40600 },
    { ...blank, id: "h-G-003-c", animal_id: "a-G-003", log_type: "Vet Check", event_date: d(85), description: "Pre-sale health check – fit for market", vet_name: "Dr. Ahmed Farah" },
  ];

  const cost = (id: string, day: number, category: string, description: string, amount: number, paid_by_ref: string) => ({ id, cycle_id: cycle, cost_date: d(day), category, description, amount, paid_by_ref, notes: null });
  const cycle_costs = [
    cost("c1", 1, "Feed & Fodder", "Hay + concentrate, weeks 1–4", 18000, "QJA1F2G3H4"),
    cost("c2", 29, "Feed & Fodder", "Hay + concentrate, weeks 5–8", 18000, "QKB2G3H4J5"),
    cost("c3", 57, "Feed & Fodder", "Hay + concentrate + mineral licks, weeks 9–13", 17500, "QLC3H4J5K6"),
    cost("c4", 0, "Veterinary & Medicine", "Entry vaccines, dewormers, acaricides", 6000, "QJA4J5K6L7"),
    cost("c5", 20, "Veterinary & Medicine", "ECF treatment + follow-up drugs", 2400, "QJD5K6L7M8"),
    cost("c6", 0, "Takaful Insurance", "Takaful livestock cover, 6 head", 7200, "QJA6L7M8N9"),
    cost("c7", 0, "Logistics & Transport", "Truck from collection points to feedlot", 4800, "QJA7M8N9P1"),
    cost("c8", 86, "Logistics & Transport", "Truck to Garissa livestock market", 4500, "QLE8N9P1Q2"),
    cost("c9", 60, "Labor", "Herders x2, months 1–2", 8000, "Cash – receipt 112"),
    cost("c10", 86, "Labor", "Herders x2, month 3", 4000, "Cash – receipt 131"),
  ];

  const payouts = [
    { id: "p-G-001", animal_id: "a-G-001", sale_date: d(86), final_sale_weight: 363, sale_price: 86400, mpesa_ref: "QLB4H7XK2A", is_paid: true, paid_on: d(87),
      allocated_costs_snapshot: null, gross_profit_snapshot: null, member_share_snapshot: null, asalvest_share_snapshot: null, total_payout_snapshot: null },
    { id: "p-G-002", animal_id: "a-G-002", sale_date: d(86), final_sale_weight: 330, sale_price: 78500, mpesa_ref: "QLB4H7XK2B", is_paid: true, paid_on: d(87),
      allocated_costs_snapshot: null, gross_profit_snapshot: null, member_share_snapshot: null, asalvest_share_snapshot: null, total_payout_snapshot: null },
  ];

  return {
    version: 1,
    cooperatives: [
      { id: coopA, name: "Garissa Coop A", county: "Garissa", contact_phone: "0722 111 222" },
      { id: coopB, name: "Garissa Coop B", county: "Garissa", contact_phone: "0733 333 444" },
    ],
    people: [
      { id: "u-admin", full_name: "ASALvest Admin", email: "admin@asalvest.co.ke", role: "asalvest_admin", cooperative_id: null },
      { id: "u-coopa", full_name: "Coop A Officer", email: "coopa@asalvest.co.ke", role: "cooperative_user", cooperative_id: coopA },
      { id: "u-coopb", full_name: "Coop B Officer", email: "coopb@asalvest.co.ke", role: "cooperative_user", cooperative_id: coopB },
    ],
    cycles: [
      {
        id: cycle, name: "Cycle 1 — Garissa Pilot", start_date: start, length_days: 90, planned_head_count: 50, target_adg: 0.95,
        entry_price_per_kg: 140, sale_price_per_kg: 238, pricing_basis: "live", dressing_pct: 0.55, shrinkage_pct: 0.03,
        member_share_pct: 0.7, asalvest_share_pct: 0.3, mortality_provision_pct: 0.02, cost_allocation_method: "per_head",
        modelled_entry_weight: 280, budget_feed_vet_per_head: 12000, budget_fixed_fees_per_head: 6000,
        status: "Running", is_current: true, created_at: ts(0),
      },
    ],
    members,
    animals,
    weight_logs,
    health_insurance_logs,
    cycle_costs,
    payouts,
    message_logs: [],
    audit_logs: [
      { id: "au1", table_name: "animals", record_id: "a-G-004", animal_id: "a-G-004", action: "UPDATE", changed_by_name: "ASALvest Admin", changes: { status: { from: "Active", to: "Died" }, exit_date: { from: null, to: d(35) } }, created_at: ts(35, 14) },
      { id: "au2", table_name: "payouts", record_id: "p-G-001", animal_id: "a-G-001", action: "UPDATE", changed_by_name: "ASALvest Admin", changes: { is_paid: { from: false, to: true }, mpesa_ref: { from: null, to: "QLB4H7XK2A" } }, created_at: ts(87, 11) },
      { id: "au3", table_name: "payouts", record_id: "p-G-002", animal_id: "a-G-002", action: "UPDATE", changed_by_name: "ASALvest Admin", changes: { is_paid: { from: false, to: true }, mpesa_ref: { from: null, to: "QLB4H7XK2B" } }, created_at: ts(87, 11) },
      ...list.map((a, i) => ({ id: `au-c${i}`, table_name: "animals", record_id: `a-${a.tag}`, animal_id: `a-${a.tag}`, action: "INSERT", changed_by_name: memberCoop.get(a.member) === coopA ? "Coop A Officer" : "Coop B Officer", changes: null, created_at: ts(0, 8) })),
    ],
    photos: {},
  };
}
