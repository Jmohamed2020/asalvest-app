/**
 * Fills the database with realistic Garissa sample data so every screen and
 * report shows something straight away.
 *
 *   npm run seed            (adds sample data to an empty database)
 *   npm run seed -- --reset (DELETES ALL app data first, then adds sample data)
 *
 * Needs NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env.local
 */
import { config } from "dotenv";
import { createClient } from "@supabase/supabase-js";
import { buildHerd, nairobiToday, type CycleSettings } from "../lib/calc";

config({ path: ".env.local" });
config();

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) {
  console.error("✗ Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY. Copy .env.example to .env.local and fill them in.");
  process.exit(1);
}
const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
const PASSWORD = process.env.SEED_PASSWORD || "Asalvest2026!";
const reset = process.argv.includes("--reset");

async function must<T>(p: PromiseLike<{ data: T; error: { message: string } | null }>, what: string): Promise<NonNullable<T>> {
  const { data, error } = await p;
  if (error) throw new Error(`${what}: ${error.message}`);
  return data as NonNullable<T>;
}

async function ensureUser(email: string, fullName: string, role: string, cooperativeId: string | null) {
  const { data: list } = await db.auth.admin.listUsers({ perPage: 1000 });
  let user = list?.users.find((u) => u.email === email);
  if (!user) {
    const { data, error } = await db.auth.admin.createUser({ email, password: PASSWORD, email_confirm: true, user_metadata: { full_name: fullName } });
    if (error) throw new Error(`create user ${email}: ${error.message}`);
    user = data.user;
  }
  await must(db.from("profiles").upsert({ id: user!.id, full_name: fullName, email, role, cooperative_id: cooperativeId }), "profile");
  return user!.id;
}

async function main() {
  const { count } = await db.from("animals").select("id", { count: "exact", head: true });
  if ((count ?? 0) > 0 && !reset) {
    console.log("The database already has animals. Nothing was changed.");
    console.log("To wipe everything and reload the sample data, run:  npm run seed -- --reset");
    return;
  }
  if (reset) {
    console.log("Deleting existing app data…");
    for (const t of ["message_logs", "payouts", "health_insurance_logs", "weight_logs", "cycle_costs", "animals", "members", "profiles", "cycles", "cooperatives"]) {
      await must(db.from(t).delete().not("id", "is", null), `clear ${t}`);
    }
    await must(db.from("audit_logs").delete().gte("id", 0), "clear audit_logs");
  }

  console.log("Creating cooperatives…");
  const coops = await must(
    db.from("cooperatives").insert([
      { name: "Garissa Coop A", county: "Garissa", contact_phone: "0722 111 222" },
      { name: "Garissa Coop B", county: "Garissa", contact_phone: "0733 333 444" },
    ]).select(),
    "cooperatives",
  );
  const coopA = coops.find((c) => c.name.endsWith("A"))!.id;
  const coopB = coops.find((c) => c.name.endsWith("B"))!.id;

  console.log("Creating logins…");
  await ensureUser("admin@asalvest.co.ke", "ASALvest Admin", "asalvest_admin", null);
  await ensureUser("coopa@asalvest.co.ke", "Coop A Officer", "cooperative_user", coopA);
  await ensureUser("coopb@asalvest.co.ke", "Coop B Officer", "cooperative_user", coopB);

  console.log("Creating cycles…");
  const base = {
    length_days: 90, planned_head_count: 50, target_adg: 1.5, entry_price_per_kg: 200, sale_price_per_kg: 278,
    pricing_basis: "live", dressing_pct: 0.55, shrinkage_pct: 0.03, member_share_pct: 0.7, asalvest_share_pct: 0.3,
    mortality_provision_pct: 0.02, cost_allocation_method: "per_head", modelled_entry_weight: 300,
    budget_feed_vet_per_head: 24750, budget_fixed_fees_per_head: 12800,
  };
  const cycles = await must(
    db.from("cycles").insert([
      { ...base, name: "Cycle 1", start_date: "2026-09-01", status: "Running", is_current: false },
      { ...base, name: "Cycle 2", start_date: "2026-11-20", status: "Running", is_current: true, planned_head_count: 60 },
    ]).select(),
    "cycles",
  );
  const c1 = cycles.find((c) => c.name === "Cycle 1")!.id;
  const c2 = cycles.find((c) => c.name === "Cycle 2")!.id;

  console.log("Creating members…");
  const members = await must(
    db.from("members").insert([
      { cooperative_id: coopA, full_name: "Abdi Hassan", phone: "0722 000 000", national_id: "23456781", gender: "Male", is_youth: false },
      { cooperative_id: coopA, full_name: "Halima Abdullahi", phone: "0711 234 567", national_id: "34567812", gender: "Female", is_youth: true },
      { cooperative_id: coopA, full_name: "Amina Ibrahim", phone: "0745 678 901", national_id: "35678123", gender: "Female", is_youth: true },
      { cooperative_id: coopA, full_name: "Sahra Yusuf", phone: "0768 901 234", national_id: "28901234", gender: "Female", is_youth: false },
      { cooperative_id: coopB, full_name: "Fatuma Ali", phone: "0722 345 678", national_id: "21234567", gender: "Female", is_youth: false },
      { cooperative_id: coopB, full_name: "Hussein Omar", phone: "0733 456 789", national_id: "22345678", gender: "Male", is_youth: false },
      { cooperative_id: coopB, full_name: "Mohamed Noor", phone: "0790 567 890", national_id: "36789012", gender: "Male", is_youth: true },
    ]).select(),
    "members",
  );
  const m = (name: string) => members.find((x) => x.full_name === name)!.id;

  console.log("Registering animals…");
  type A = { tag: string; member: string; cycle: string; breed: string; sex: string; date: string; kg: number; price?: number; adv?: number; status?: string; exit?: string; weights: number[]; notes?: string; policy?: string; cover?: string };
  const list: A[] = [
    { tag: "G-001", member: "Abdi Hassan", cycle: c1, breed: "Somali Boran", sex: "Bull", date: "2026-09-01", kg: 300, status: "Sold", exit: "2026-11-30", weights: [321, 342, 363, 384, 405, 426], notes: "Example animal from the tracker" },
    { tag: "G-002", member: "Halima Abdullahi", cycle: c1, breed: "Orma Boran", sex: "Bull", date: "2026-09-01", kg: 285, adv: 20000, status: "Sold", exit: "2026-11-30", weights: [305, 326, 346, 368, 389, 411] },
    { tag: "G-003", member: "Fatuma Ali", cycle: c1, breed: "Somali Boran", sex: "Steer", date: "2026-09-02", kg: 320, status: "Sold", exit: "2026-11-30", weights: [330, 341, 349, 360, 368, 375], notes: "Slow gainer – tick-borne illness in week 3" },
    { tag: "G-004", member: "Hussein Omar", cycle: c1, breed: "Surqo", sex: "Bull", date: "2026-09-02", kg: 310, status: "Died", exit: "2026-10-08", weights: [322], cover: "Settled" },
    { tag: "G-005", member: "Mohamed Noor", cycle: c1, breed: "Orma Boran", sex: "Bull", date: "2026-09-03", kg: 295, weights: [316, 337, 358, 379, 399, 420], notes: "Ready for sale – waiting for buyer" },
    { tag: "G-006", member: "Amina Ibrahim", cycle: c1, breed: "Somali Boran", sex: "Heifer", date: "2026-09-03", kg: 300, adv: 0, status: "Sold", exit: "2026-11-30", weights: [320, 340, 361, 381, 400, 419] },
    { tag: "G-007", member: "Sahra Yusuf", cycle: c2, breed: "Somali Boran", sex: "Bull", date: "2026-11-20", kg: 305, price: 205, weights: [327] },
    { tag: "G-008", member: "Abdi Hassan", cycle: c2, breed: "Orma Boran", sex: "Steer", date: "2026-11-20", kg: 290, price: 205, weights: [310] },
    { tag: "G-009", member: "Mohamed Noor", cycle: c2, breed: "Somali Boran", sex: "Bull", date: "2026-11-21", kg: 315, price: 205, adv: 15000, weights: [336] },
    { tag: "G-010", member: "Fatuma Ali", cycle: c2, breed: "Shoat", sex: "Cull Cow", date: "2026-11-21", kg: 260, price: 180, weights: [274] },
  ];
  const animals = await must(
    db.from("animals").insert(
      list.map((a) => ({
        tag_id: a.tag, member_id: m(a.member), cooperative_id: coopA, cycle_id: a.cycle, breed: a.breed, sex_class: a.sex,
        entry_date: a.date, entry_weight: a.kg, entry_price_per_kg: a.price ?? 200, paid_at_entry: a.adv != null,
        advance_amount: a.adv ?? 0, status: a.status ?? "Active", exit_date: a.exit ?? null, notes: a.notes ?? null,
        takaful_policy_no: `TKF-2026-${a.tag.slice(2)}`, insured_value: Math.round(a.kg * (a.price ?? 200) * 1.2), coverage_status: a.cover ?? "Active",
      })),
    ).select("id, tag_id, entry_date"),
    "animals",
  );
  const aid = (tag: string) => animals.find((x) => x.tag_id === tag)!.id;

  console.log("Adding weighings…");
  const weights = list.flatMap((a) =>
    a.weights.map((kg, i) => {
      const day = (i + 1) * 14;
      const d = new Date(a.date + "T00:00:00Z");
      d.setUTCDate(d.getUTCDate() + day);
      return { animal_id: aid(a.tag), day_number: day, weight_kg: kg, weighed_on: d.toISOString().slice(0, 10) };
    }),
  );
  await must(db.from("weight_logs").insert(weights), "weights");

  console.log("Adding vet and Takaful records…");
  const health: Record<string, unknown>[] = [];
  for (const a of list) {
    health.push({ animal_id: aid(a.tag), log_type: "Vaccination", event_date: a.date, description: "FMD + LSD vaccines at entry", vet_name: "Dr. Ahmed Farah", cost: 350 });
    health.push({ animal_id: aid(a.tag), log_type: "Deworming", event_date: a.date, description: "Albendazole drench", vet_name: "Dr. Ahmed Farah", cost: 150 });
  }
  health.push(
    { animal_id: aid("G-003"), log_type: "Illness", event_date: "2026-09-22", description: "Fever, suspected East Coast Fever", vet_name: "Dr. Ahmed Farah", cost: 0 },
    { animal_id: aid("G-003"), log_type: "Treatment", event_date: "2026-09-22", description: "Buparvaquone injection + acaricide spray", vet_name: "Dr. Ahmed Farah", cost: 2800 },
    { animal_id: aid("G-004"), log_type: "Illness", event_date: "2026-10-05", description: "Bloat and respiratory distress", vet_name: "Dr. Ahmed Farah", cost: 1500 },
    { animal_id: aid("G-004"), log_type: "Mortality", event_date: "2026-10-08", description: "Died in pen 3", incident_cause: "Pneumonia (post-mortem confirmed)", cost: 0 },
    { animal_id: aid("G-004"), log_type: "Takaful Claim", event_date: "2026-10-30", description: "Claim TKF-C-0041 settled", incident_cause: "Mortality – pneumonia", claim_payout: 62000 },
    { animal_id: aid("G-005"), log_type: "Vet Check", event_date: "2026-11-25", description: "Pre-sale health check – fit for market", vet_name: "Dr. Ahmed Farah", cost: 0 },
  );
  // Every row needs the same columns for a bulk insert
  const blank = { description: null, vet_name: null, cost: 0, incident_cause: null, claim_payout: 0 };
  await must(db.from("health_insurance_logs").insert(health.map((h) => ({ ...blank, ...h }))), "health");

  console.log("Adding cycle costs…");
  const cost = (cycle_id: string, cost_date: string, category: string, description: string, amount: number, paid_by_ref: string) => ({ cycle_id, cost_date, category, description, amount, paid_by_ref });
  await must(
    db.from("cycle_costs").insert([
      cost(c1, "2026-09-05", "Feed & Fodder", "Hay + concentrate, weeks 1-4", 40000, "QFX12ABC"),
      cost(c1, "2026-10-03", "Feed & Fodder", "Hay + concentrate, weeks 5-8", 40000, "QGA34DEF"),
      cost(c1, "2026-10-31", "Feed & Fodder", "Hay + concentrate, weeks 9-13", 40000, "QHB56GHI"),
      cost(c1, "2026-09-02", "Veterinary & Medicine", "Vaccines, dewormers, acaricides", 14000, "QFY78JKL"),
      cost(c1, "2026-09-30", "Water & Utilities", "Water bowser, 3 months", 4500, "QGZ90MNO"),
      cost(c1, "2026-11-28", "Labor", "Herders x2, 3 months", 18000, "Cash"),
      cost(c1, "2026-09-01", "Takaful Insurance", "Takaful cover, 6 head", 9000, "QFX11PQR"),
      cost(c1, "2026-09-01", "Logistics & Transport", "Truck to feedlot", 6000, "QFX22STU"),
      cost(c1, "2026-11-30", "Logistics & Transport", "Truck to Garissa market", 6000, "QHC33VWX"),
      cost(c1, "2026-11-30", "County Fees & Cess", "Livestock movement permit + cess", 3000, "Receipt 4471"),
      cost(c1, "2026-11-30", "Agent Commission", "Market broker", 7500, "QHC44YZA"),
      cost(c2, "2026-11-20", "Feed & Fodder", "Hay + concentrate, weeks 1-2", 22000, "QJD55BCD"),
      cost(c2, "2026-11-20", "Veterinary & Medicine", "Entry vaccines + dewormers", 6000, "QJD66EFG"),
      cost(c2, "2026-11-20", "Takaful Insurance", "Takaful cover, 4 head", 6000, "QJD77HIJ"),
      cost(c2, "2026-11-20", "Logistics & Transport", "Truck to feedlot", 4000, "QJD88KLM"),
      cost(c2, "2026-12-04", "Labor", "Herder, 2 weeks", 3000, "Cash"),
    ]),
    "costs",
  );

  console.log("Recording sales and payouts…");
  const sales = [
    { tag: "G-001", kg: 432, price: 120000, ref: "QKL4X2AB1", paid: true },
    { tag: "G-002", kg: 415, price: 116200, ref: "QKL4X2AB2", paid: true },
    { tag: "G-003", kg: 378, price: 92000, ref: "QKL4X2AB3", paid: true },
    { tag: "G-006", kg: 421, price: 117000, ref: null, paid: false },
  ];
  await must(
    db.from("payouts").insert(
      sales.map((s) => ({ animal_id: aid(s.tag), sale_date: "2026-11-30", final_sale_weight: s.kg, sale_price: s.price, mpesa_ref: s.ref, is_paid: s.paid, paid_on: s.paid ? "2026-12-02" : null })),
    ),
    "payouts",
  );

  // Freeze the paid payouts exactly as the app does when "Paid" is ticked.
  const [cyc, an, ws, po, co] = await Promise.all([
    must(db.from("cycles").select("*"), "cycles"),
    must(db.from("animals").select("*"), "animals"),
    must(db.from("weight_logs").select("*"), "weights"),
    must(db.from("payouts").select("*"), "payouts"),
    must(db.from("cycle_costs").select("*"), "costs"),
  ]);
  const { rows } = buildHerd({ cycles: cyc as CycleSettings[], animals: an, weights: ws, payouts: po, costs: co, today: nairobiToday() });
  for (const r of rows.filter((x) => x.payout?.is_paid && x.waterfall)) {
    const w = r.waterfall!;
    await must(
      db.from("payouts").update({
        allocated_costs_snapshot: w.allocatedCosts, gross_profit_snapshot: w.grossProfit, member_share_snapshot: w.memberShare,
        asalvest_share_snapshot: w.asalvestShare, total_payout_snapshot: w.totalPayout,
      }).eq("animal_id", r.id),
      "snapshot",
    );
  }

  console.log("Adding message history…");
  await must(
    db.from("message_logs").insert([
      { cycle_id: c1, member_id: m("Abdi Hassan"), animal_id: aid("G-001"), channel: "sms", template: "welcome", recipient_phone: "+254722000000", body: "Salaam Abdi Hassan! Your animal G-001 entered ASALvest at 300 kg. Over the next 90 days we will feed, treat & protect it, sending updates every 2 weeks. Your animal stays yours. Karibu ASALvest!", status: "Simulated", provider: "mock" },
      { cycle_id: c1, member_id: m("Fatuma Ali"), animal_id: aid("G-003"), channel: "whatsapp", template: "progress", recipient_phone: "+254722345678", body: "Salaam Fatuma Ali! ASALvest update for G-003: weight now 349 kg (+29 kg since entry). Projected sale value: KSh 97,022. Your animal, your wealth - ASALvest.", status: "Simulated", provider: "mock" },
    ]),
    "messages",
  );

  console.log("\n✓ Sample data loaded.\n");
  console.log("Log in with (password for all: " + PASSWORD + "):");
  console.log("  ASALvest admin:  admin@asalvest.co.ke");
  console.log("  Garissa Coop A:  coopa@asalvest.co.ke");
  console.log("  Garissa Coop B:  coopb@asalvest.co.ke");
  console.log("\nChange these passwords before real use (Coops & Logins tab, or Supabase > Authentication).");
}

main().catch((e) => {
  console.error("✗ Seed failed:", e.message);
  process.exit(1);
});
