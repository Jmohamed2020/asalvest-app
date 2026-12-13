/**
 * Demo mode data store. Everything lives in this browser (localStorage when
 * available, otherwise memory) and is calculated with the same formulas as
 * the real app (lib/calc.ts).
 */
import {
  buildHerd, herdKpis, nairobiToday, addDays, daysOnFeed, WEIGH_DAYS, type CycleSettings, type HerdRow, type RawAnimal,
} from "@/lib/calc";
import type { CycleRow, CostLedgerRow, Cooperative } from "@/lib/data/types";
import { buildStatement, type StatementData } from "@/lib/data/statement";
import { shapeCoopAnimals, type CoopAnimal } from "@/lib/data/coop-shape";
import { bool, numOrNull, pct, str } from "@/lib/form";
import { COST_CATEGORIES } from "@/lib/constants";
import { renderMessage, TEMPLATES } from "@/lib/templates";
import { mergeVarsFor } from "@/lib/merge-vars";
import { normalizeKenyanPhone } from "@/lib/phone";
import type { ActionResult } from "@/components/action-form";
import type { SaleInput } from "@/lib/sale-input";
import type { BulkInput, BulkResult } from "@/components/composer";
import type { MessageLog } from "@/views/messages";
import type { AuditLog, HealthLog } from "@/views/case-drawer";
import { makeDemoData, uid } from "./data";

type AnimalRow = Omit<RawAnimal, "member" | "cooperative"> & { created_at: string };
export interface DemoDB {
  version: number;
  cooperatives: Cooperative[];
  people: { id: string; full_name: string | null; email: string | null; role: string; cooperative_id: string | null }[];
  cycles: CycleRow[];
  members: { id: string; cooperative_id: string; full_name: string; phone: string; national_id: string | null; gender: "Male" | "Female"; is_youth: boolean }[];
  animals: AnimalRow[];
  weight_logs: { id: string; animal_id: string; day_number: number; weight_kg: number; weighed_on: string | null }[];
  health_insurance_logs: (HealthLog & { animal_id: string })[];
  cycle_costs: CostLedgerRow[];
  payouts: {
    id: string; animal_id: string; sale_date: string | null; final_sale_weight: number | null; sale_price: number | null; mpesa_ref: string | null;
    is_paid: boolean; paid_on: string | null; allocated_costs_snapshot: number | null; gross_profit_snapshot: number | null;
    member_share_snapshot: number | null; asalvest_share_snapshot: number | null; total_payout_snapshot: number | null;
  }[];
  message_logs: (Omit<MessageLog, "member" | "animal"> & { cycle_id: string; member_id: string; animal_id: string })[];
  audit_logs: (AuditLog & { animal_id: string; record_id: string })[];
  photos: Record<string, string>;
}

export type Session = { role: "admin" } | { role: "coop"; coopId: string } | null;

const KEY = "asalvest-demo-v1";
let db: DemoDB = load();
let session: Session = null;
let version = 0;
const listeners = new Set<() => void>();

function load(): DemoDB {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as DemoDB;
      if (parsed.version === 1) return parsed;
    }
  } catch {
    /* storage unavailable: use memory */
  }
  return fresh();
}

function fresh(): DemoDB {
  const d = makeDemoData();
  freezePaid(d);
  seedMessages(d);
  return d;
}

function persist() {
  try {
    localStorage.setItem(KEY, JSON.stringify(db));
  } catch {
    /* quota or sandbox: keep going in memory */
  }
}

function commit() {
  version++;
  persist();
  listeners.forEach((l) => l());
}

export const demoStore = {
  subscribe(l: () => void) {
    listeners.add(l);
    return () => listeners.delete(l);
  },
  getVersion: () => version,
  getSession: () => session,
  setSession(s: Session) {
    session = s;
    commit();
  },
  reset() {
    db = fresh();
    commit();
  },
  get db() {
    return db;
  },
};

// ---------------------------------------------------------------------------
// Read helpers (the demo's version of the database queries)
// ---------------------------------------------------------------------------

const actorName = () => {
  if (session?.role === "admin") return "ASALvest Admin";
  const s = session;
  if (s?.role === "coop") return db.people.find((p) => p.cooperative_id === s.coopId)?.full_name ?? "Cooperative staff";
  return "Demo";
};
const coopScope = () => (session?.role === "coop" ? session.coopId : null);

function joinedAnimals(d: DemoDB = db): RawAnimal[] {
  const members = new Map(d.members.map((m) => [m.id, m]));
  const coops = new Map(d.cooperatives.map((c) => [c.id, c]));
  return d.animals.map((a) => ({ ...a, member: members.get(a.member_id) ?? null, cooperative: coops.get(a.cooperative_id) ?? null }));
}

export function sortedCycles(): CycleRow[] {
  return [...db.cycles].sort((a, b) => (a.start_date ?? "").localeCompare(b.start_date ?? ""));
}

/** Same result as loadHerd() in the real app. */
export function herd(cycleId: string, d: DemoDB = db) {
  const inCycle = <T extends { cycle_id: string }>(r: T) => cycleId === "all" || r.cycle_id === cycleId;
  const animals = joinedAnimals(d).filter(inCycle);
  const ids = new Set(animals.map((a) => a.id));
  const costs = d.cycle_costs.filter(inCycle).sort((a, b) => b.cost_date.localeCompare(a.cost_date));
  const today = nairobiToday();
  const { rows, basis } = buildHerd({
    cycles: d.cycles,
    animals,
    weights: d.weight_logs.filter((w) => ids.has(w.animal_id)),
    payouts: d.payouts.filter((p) => ids.has(p.animal_id)),
    costs,
    claims: d.health_insurance_logs.filter((h) => ids.has(h.animal_id) && h.claim_payout > 0),
    today,
  });
  return { rows, costs, basis, kpis: herdKpis(rows, costs), today };
}

export function coopAnimals(coopId: string) {
  const members = new Map(db.members.map((m) => [m.id, m]));
  const list: CoopAnimal[] = db.animals
    .filter((a) => a.cooperative_id === coopId)
    .map((a) => {
      const p = db.payouts.find((x) => x.animal_id === a.id);
      return {
        ...a,
        member: members.get(a.member_id) ?? null,
        weight_logs: db.weight_logs.filter((w) => w.animal_id === a.id),
        payouts: p ? { sale_date: p.sale_date, final_sale_weight: p.final_sale_weight, is_paid: p.is_paid } : null,
      } as CoopAnimal;
    })
    .sort((a, b) => a.tag_id.localeCompare(b.tag_id, undefined, { numeric: true }));
  return shapeCoopAnimals(list);
}

/** Mirrors the database function member_statement(). Cooperatives only get their own animals. */
export function statement(tag: string) {
  const a = db.animals.find((x) => x.tag_id === tag);
  if (!a) return null;
  const scope = coopScope();
  if (scope && a.cooperative_id !== scope) return null;
  const cycle = db.cycles.find((c) => c.id === a.cycle_id)!;
  const today = nairobiToday();
  const elig = db.animals.filter((x) => x.cycle_id === a.cycle_id && (x.status === "Active" || x.status === "Sold"));
  const heads = elig.length;
  const days = elig.reduce((s, x) => s + daysOnFeed(x.entry_date, x.exit_date, today), 0);
  const costs = db.cycle_costs.filter((c) => c.cycle_id === a.cycle_id);
  const total = costs.reduce((s, c) => s + Number(c.amount), 0);
  const share = a.status === "Died" ? 0 : cycle.cost_allocation_method === "animal_days" ? (days > 0 ? daysOnFeed(a.entry_date, a.exit_date, today) / days : 0) : heads > 0 ? 1 / heads : 0;
  const byCat = new Map<string, number>();
  costs.forEach((c) => byCat.set(c.category, (byCat.get(c.category) ?? 0) + Number(c.amount)));
  const data: StatementData = {
    animal: a,
    member: db.members.find((m) => m.id === a.member_id)!,
    cooperative: db.cooperatives.find((c) => c.id === a.cooperative_id)!,
    cycle,
    weights: db.weight_logs.filter((w) => w.animal_id === a.id).sort((x, y) => x.day_number - y.day_number),
    health: db.health_insurance_logs.filter((h) => h.animal_id === a.id).sort((x, y) => x.event_date.localeCompare(y.event_date)),
    payout: db.payouts.find((p) => p.animal_id === a.id) ?? null,
    allocation: {
      method: cycle.cost_allocation_method,
      share_of_cycle_costs: share,
      allocated_total: Math.round(total * share * 100) / 100,
      by_category: [...byCat.entries()].sort((x, y) => y[1] - x[1]).map(([category, amt]) => ({ category, amount: Math.round(amt * share * 100) / 100 })),
    },
  };
  return buildStatement(data, a.photo_path ? db.photos[a.photo_path] ?? null : null);
}

export function drawerData(animalId: string) {
  return {
    logs: db.health_insurance_logs.filter((h) => h.animal_id === animalId).sort((a, b) => b.event_date.localeCompare(a.event_date)),
    audit: db.audit_logs.filter((a) => a.animal_id === animalId).sort((a, b) => b.created_at.localeCompare(a.created_at)),
  };
}

export function messageHistory(cycleId: string): MessageLog[] {
  const members = new Map(db.members.map((m) => [m.id, m]));
  const animals = new Map(db.animals.map((a) => [a.id, a]));
  return db.message_logs
    .filter((m) => cycleId === "all" || m.cycle_id === cycleId)
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .map((m) => ({ ...m, member: { full_name: members.get(m.member_id)?.full_name ?? "" }, animal: { tag_id: animals.get(m.animal_id)?.tag_id ?? "" } }));
}

export function peopleList() {
  const coops = new Map(db.cooperatives.map((c) => [c.id, c]));
  return db.people.map((p) => ({ ...p, cooperative: p.cooperative_id ? { name: coops.get(p.cooperative_id)?.name ?? "" } : null }));
}

// ---------------------------------------------------------------------------
// Write helpers (the demo's version of the server actions)
// ---------------------------------------------------------------------------

function audit(table: string, recordId: string, animalId: string, action: string, changes: Record<string, unknown> | null) {
  db.audit_logs.push({ id: uid("au"), table_name: table, record_id: recordId, animal_id: animalId, action, changed_by_name: actorName(), changes, created_at: new Date().toISOString() });
}
function diff<T extends object>(before: T, after: Partial<T>) {
  const out: Record<string, { from: unknown; to: unknown }> = {};
  for (const [k, v] of Object.entries(after)) {
    const old = (before as Record<string, unknown>)[k];
    if (old !== v && !(old == null && v == null)) out[k] = { from: old ?? null, to: v ?? null };
  }
  return Object.keys(out).length ? out : null;
}
const ok = (message: string): ActionResult => ({ ok: true, message });
const fail = (message: string): ActionResult => ({ ok: false, message });

function freezePaid(d: DemoDB) {
  for (const p of d.payouts.filter((x) => x.is_paid)) {
    const a = d.animals.find((x) => x.id === p.animal_id)!;
    const r = herd(a.cycle_id, d).rows.find((x) => x.id === a.id);
    const w = r?.waterfall;
    if (w) Object.assign(p, { allocated_costs_snapshot: w.allocatedCosts, gross_profit_snapshot: w.grossProfit, member_share_snapshot: w.memberShare, asalvest_share_snapshot: w.asalvestShare, total_payout_snapshot: w.totalPayout });
  }
}

function seedMessages(d: DemoDB) {
  const { rows } = herd("all", d);
  const start = d.cycles[0].start_date!;
  const at = (day: number, h: number) => `${addDays(start, day)}T${h}:00:00+03:00`;
  for (const r of rows) {
    const vars = mergeVarsFor(r);
    const push = (template: keyof typeof TEMPLATES, day: number, channel: "sms" | "whatsapp", v = vars) =>
      d.message_logs.push({
        id: uid("msg"), cycle_id: r.cycle_id, member_id: r.member_id, animal_id: r.id, channel, template, recipient_phone: normalizeKenyanPhone(r.member?.phone ?? "") ?? "",
        body: renderMessage(template, v), status: "Simulated", error: null, created_at: at(day, 10),
      });
    push("welcome", 0, "sms");
    // biweekly update as of the latest weighing
    if (r.status !== "Died") {
      const lastDay = Math.max(...Object.keys(r.weights).map(Number));
      const kg = r.weights[lastDay];
      push("progress", lastDay, "whatsapp", { ...vars, latest_weight: kg, total_gain: kg - Number(r.entry_weight), projected_sale: kg * Number(r.cycle.sale_price_per_kg) });
    }
    if (r.status === "Sold") push("sale", 87, "sms");
  }
}

export const actions = {
  async registerAnimal(_: ActionResult, fd: FormData): Promise<ActionResult> {
    const isAdmin = session?.role === "admin";
    const coopId = isAdmin ? str(fd, "cooperative_id") : coopScope();
    if (!coopId) return fail("Please choose a cooperative.");
    const tag = str(fd, "tag_id")?.toUpperCase();
    if (!tag) return fail("Ear tag ID is required.");
    if (db.animals.some((a) => a.tag_id === tag)) return fail(`Tag ${tag} is already registered. Each ear tag must be unique.`);
    const entryWeight = numOrNull(fd, "entry_weight");
    const price = numOrNull(fd, "entry_price_per_kg");
    if (!entryWeight || entryWeight <= 0) return fail("Entry weight must be more than 0 kg.");
    if (price == null || price < 0) return fail("Please enter the buy price per kg.");
    const cycleId = (isAdmin ? str(fd, "cycle_id") : null) ?? db.cycles.find((c) => c.is_current)?.id;
    if (!cycleId) return fail("No current cycle is set. Ask ASALvest to mark a cycle as current.");

    let memberId = str(fd, "member_id");
    if (!memberId || memberId === "new") {
      const name = str(fd, "full_name");
      const phone = str(fd, "phone");
      const gender = str(fd, "gender");
      if (!name || !phone || !gender) return fail("For a new member, name, phone and gender are required.");
      const nid = str(fd, "national_id");
      if (nid && db.members.some((m) => m.cooperative_id === coopId && m.national_id === nid)) return fail("A member with that National ID already exists – choose them from the list.");
      memberId = uid("m");
      db.members.push({ id: memberId, cooperative_id: coopId, full_name: name, phone, national_id: nid, gender: gender as "Male" | "Female", is_youth: bool(fd, "is_youth") });
    }
    const member = db.members.find((m) => m.id === memberId);
    if (!member || member.cooperative_id !== coopId) return fail("That member belongs to another cooperative.");

    let photoPath: string | null = null;
    const photo = fd.get("photo");
    if (photo instanceof File && photo.size > 0) {
      if (photo.size > 5 * 1024 * 1024) return fail("Photo is too large (max 5 MB).");
      photoPath = `${tag}/${Date.now()}`;
      db.photos[photoPath] = await shrinkPhoto(photo);
    }
    const paid = bool(fd, "paid_at_entry");
    const id = uid("a");
    const row: AnimalRow = {
      id, tag_id: tag, member_id: memberId, cooperative_id: coopId, cycle_id: cycleId, breed: str(fd, "breed") ?? "Somali Boran",
      sex_class: str(fd, "sex_class") ?? "Bull", entry_date: str(fd, "entry_date") ?? nairobiToday(), entry_weight: entryWeight,
      entry_price_per_kg: price, entry_value: Math.round(entryWeight * price * 100) / 100, paid_at_entry: paid,
      advance_amount: paid ? numOrNull(fd, "advance_amount") ?? 0 : 0, photo_path: photoPath, notes: str(fd, "notes"), status: "Active",
      exit_date: null, takaful_policy_no: null, insured_value: null, coverage_status: null, created_at: new Date().toISOString(),
    };
    db.animals.push(row);
    audit("animals", id, id, "INSERT", null);
    commit();
    return ok(`Animal ${tag} registered.`);
  },

  async saveCycle(_: ActionResult, fd: FormData): Promise<ActionResult> {
    const id = str(fd, "id");
    const member = pct(fd, "member_share_pct") ?? 0.7;
    const asalvest = pct(fd, "asalvest_share_pct") ?? 0.3;
    if (Math.abs(member + asalvest - 1) > 0.0001) return fail("Member share + ASALvest share must add up to 100%.");
    const name = str(fd, "name");
    if (!name) return fail("Please give the cycle a name.");
    if (db.cycles.some((c) => c.name === name && c.id !== id)) return fail("A cycle with that name already exists.");
    const row = {
      name, start_date: str(fd, "start_date"), length_days: numOrNull(fd, "length_days") ?? 90, planned_head_count: numOrNull(fd, "planned_head_count") ?? 0,
      target_adg: numOrNull(fd, "target_adg") ?? 1.5, entry_price_per_kg: numOrNull(fd, "entry_price_per_kg") ?? 200, sale_price_per_kg: numOrNull(fd, "sale_price_per_kg") ?? 278,
      pricing_basis: (str(fd, "pricing_basis") === "carcass" ? "carcass" : "live") as CycleSettings["pricing_basis"], dressing_pct: pct(fd, "dressing_pct") ?? 0.55,
      shrinkage_pct: pct(fd, "shrinkage_pct") ?? 0, member_share_pct: member, asalvest_share_pct: asalvest, mortality_provision_pct: pct(fd, "mortality_provision_pct") ?? 0.02,
      cost_allocation_method: (str(fd, "cost_allocation_method") === "animal_days" ? "animal_days" : "per_head") as CycleSettings["cost_allocation_method"],
      modelled_entry_weight: numOrNull(fd, "modelled_entry_weight") ?? 300, budget_feed_vet_per_head: numOrNull(fd, "budget_feed_vet_per_head") ?? 0,
      budget_fixed_fees_per_head: numOrNull(fd, "budget_fixed_fees_per_head") ?? 0, status: str(fd, "status") ?? "Running", is_current: fd.get("is_current") === "on",
    };
    if (row.is_current) db.cycles.forEach((c) => (c.is_current = false));
    if (id) Object.assign(db.cycles.find((c) => c.id === id)!, row);
    else db.cycles.push({ ...row, id: uid("cycle"), created_at: new Date().toISOString() });
    commit();
    return ok(id ? "Cycle settings saved." : "New cycle created.");
  },

  async saveWeights(animalId: string, entryDate: string, values: Record<number, string>): Promise<ActionResult> {
    for (const d of WEIGH_DAYS) {
      const raw = (values[d] ?? "").trim();
      const existing = db.weight_logs.find((w) => w.animal_id === animalId && w.day_number === d);
      if (raw === "") {
        if (existing) {
          db.weight_logs = db.weight_logs.filter((w) => w !== existing);
          audit("weight_logs", existing.id, animalId, "DELETE", { day_number: d, weight_kg: existing.weight_kg });
        }
        continue;
      }
      const kg = parseFloat(raw);
      if (!Number.isFinite(kg) || kg <= 0) return fail(`Day ${d}: "${raw}" is not a valid weight.`);
      if (kg > 1500) return fail(`Day ${d}: ${kg} kg looks too heavy – please check.`);
      if (existing) {
        if (existing.weight_kg !== kg) {
          audit("weight_logs", existing.id, animalId, "UPDATE", { weight_kg: { from: existing.weight_kg, to: kg } });
          existing.weight_kg = kg;
        }
      } else {
        const id = uid("w");
        db.weight_logs.push({ id, animal_id: animalId, day_number: d, weight_kg: kg, weighed_on: addDays(entryDate, d) });
        audit("weight_logs", id, animalId, "INSERT", { day_number: d, weight_kg: kg });
      }
    }
    commit();
    return ok("Saved");
  },

  async updateAnimal(_: ActionResult, fd: FormData): Promise<ActionResult> {
    const a = db.animals.find((x) => x.id === str(fd, "id"));
    if (!a) return fail("Animal not found.");
    const status = (str(fd, "status") ?? "Active") as AnimalRow["status"];
    const exitDate = str(fd, "exit_date");
    if (status !== "Active" && !exitDate) return fail("Please enter the date the animal was sold or died.");
    const paid = fd.get("paid_at_entry") === "on";
    const w = numOrNull(fd, "entry_weight") ?? a.entry_weight;
    const p = numOrNull(fd, "entry_price_per_kg") ?? a.entry_price_per_kg;
    const next: Partial<AnimalRow> = {
      status, exit_date: status === "Active" ? null : exitDate, breed: str(fd, "breed") ?? a.breed, sex_class: str(fd, "sex_class") ?? a.sex_class,
      entry_date: str(fd, "entry_date") ?? a.entry_date, entry_weight: w, entry_price_per_kg: p, entry_value: Math.round(w * p * 100) / 100,
      paid_at_entry: paid, advance_amount: paid ? numOrNull(fd, "advance_amount") ?? 0 : 0, takaful_policy_no: str(fd, "takaful_policy_no"),
      insured_value: numOrNull(fd, "insured_value"), coverage_status: str(fd, "coverage_status"), notes: str(fd, "notes"),
    };
    const changes = diff(a, next);
    Object.assign(a, next);
    if (changes) audit("animals", a.id, a.id, "UPDATE", changes);
    commit();
    return ok("Animal updated.");
  },

  async addHealthLog(_: ActionResult, fd: FormData): Promise<ActionResult> {
    const animalId = str(fd, "animal_id")!;
    const logType = str(fd, "log_type");
    const eventDate = str(fd, "event_date");
    if (!logType || !eventDate) return fail("Type and date are required.");
    const id = uid("h");
    db.health_insurance_logs.push({
      id, animal_id: animalId, log_type: logType, event_date: eventDate, description: str(fd, "description"), vet_name: str(fd, "vet_name"),
      cost: numOrNull(fd, "cost") ?? 0, incident_cause: str(fd, "incident_cause"), claim_payout: numOrNull(fd, "claim_payout") ?? 0,
    });
    audit("health_insurance_logs", id, animalId, "INSERT", { log_type: logType, event_date: eventDate });
    const a = db.animals.find((x) => x.id === animalId)!;
    if (logType === "Mortality" && a.status === "Active") {
      audit("animals", a.id, a.id, "UPDATE", { status: { from: "Active", to: "Died" }, exit_date: { from: null, to: eventDate } });
      Object.assign(a, { status: "Died", exit_date: eventDate });
    }
    if (logType === "Takaful Claim") a.coverage_status = (numOrNull(fd, "claim_payout") ?? 0) > 0 ? "Settled" : "Claim Filed";
    commit();
    return ok("Record added.");
  },

  deleteHealthLog(fd: FormData) {
    const h = db.health_insurance_logs.find((x) => x.id === str(fd, "id"));
    if (!h) return;
    db.health_insurance_logs = db.health_insurance_logs.filter((x) => x !== h);
    audit("health_insurance_logs", h.id, h.animal_id, "DELETE", { log_type: h.log_type, event_date: h.event_date });
    commit();
  },

  async addCost(_: ActionResult, fd: FormData): Promise<ActionResult> {
    const amount = numOrNull(fd, "amount");
    const category = str(fd, "category");
    const cycleId = str(fd, "cycle_id");
    if (!cycleId) return fail("Choose a cycle.");
    if (!category || !COST_CATEGORIES.includes(category)) return fail("Choose a category.");
    if (amount == null || amount < 0) return fail("Enter the amount in KSh.");
    const description = str(fd, "description");
    if (!description) return fail("Add a short description.");
    db.cycle_costs.push({ id: uid("c"), cycle_id: cycleId, cost_date: str(fd, "cost_date") ?? nairobiToday(), category, description, amount, paid_by_ref: str(fd, "paid_by_ref"), notes: str(fd, "notes") });
    commit();
    return ok(`Recorded KSh ${amount.toLocaleString("en-KE")}.`);
  },

  deleteCost(fd: FormData) {
    db.cycle_costs = db.cycle_costs.filter((c) => c.id !== str(fd, "id"));
    commit();
  },

  async savePayout(input: SaleInput): Promise<ActionResult> {
    const n = (s: string) => {
      const v = parseFloat(s.replace(/,/g, ""));
      return Number.isFinite(v) ? v : null;
    };
    const a = db.animals.find((x) => x.id === input.animalId)!;
    const price = n(input.sale_price);
    const existing = db.payouts.find((p) => p.animal_id === a.id);
    if (price == null) {
      if (input.is_paid) return fail("Enter the sale price before marking it paid.");
      db.payouts = db.payouts.filter((p) => p.animal_id !== a.id);
      if (a.status === "Sold") Object.assign(a, { status: "Active", exit_date: null });
      audit("payouts", existing?.id ?? a.id, a.id, "DELETE", null);
      commit();
      return ok("Sale cleared.");
    }
    if (!input.sale_date) return fail("Enter the sale date.");
    if (input.is_paid && !input.mpesa_ref.trim()) return fail("Enter the M-Pesa reference before marking it paid.");
    const fields = { sale_date: input.sale_date, final_sale_weight: n(input.final_sale_weight), sale_price: price, mpesa_ref: input.mpesa_ref.trim() || null, is_paid: false };
    let p = existing;
    if (!p) {
      p = { id: uid("p"), animal_id: a.id, paid_on: null, allocated_costs_snapshot: null, gross_profit_snapshot: null, member_share_snapshot: null, asalvest_share_snapshot: null, total_payout_snapshot: null, ...fields };
      db.payouts.push(p);
      audit("payouts", p.id, a.id, "INSERT", fields);
    } else {
      const changes = diff(p, { ...fields, is_paid: input.is_paid });
      Object.assign(p, fields);
      if (changes) audit("payouts", p.id, a.id, "UPDATE", changes);
    }
    Object.assign(a, { status: "Sold", exit_date: input.sale_date });
    if (input.is_paid) {
      const w = herd(a.cycle_id).rows.find((x) => x.id === a.id)?.waterfall;
      if (!w) return fail("Could not calculate the payout.");
      Object.assign(p, {
        is_paid: true, paid_on: nairobiToday(), allocated_costs_snapshot: w.allocatedCosts, gross_profit_snapshot: w.grossProfit,
        member_share_snapshot: w.memberShare, asalvest_share_snapshot: w.asalvestShare, total_payout_snapshot: w.totalPayout,
      });
    } else {
      Object.assign(p, { paid_on: null, allocated_costs_snapshot: null, gross_profit_snapshot: null, member_share_snapshot: null, asalvest_share_snapshot: null, total_payout_snapshot: null });
    }
    commit();
    return ok(input.is_paid ? "Saved and marked paid." : "Sale saved.");
  },

  async sendBulk(input: BulkInput): Promise<BulkResult> {
    if (!input.animalIds.length) return { ok: false, message: "Select at least one member." };
    if (input.template === "custom" && !input.customText.trim()) return { ok: false, message: "Type your announcement first." };
    const { rows } = herd(input.cycleId);
    const counts = { Sent: 0, Failed: 0, Simulated: 0 };
    for (const r of rows.filter((x: HerdRow) => input.animalIds.includes(x.id))) {
      const body = renderMessage(input.template, mergeVarsFor(r), input.customText);
      const to = normalizeKenyanPhone(r.member?.phone ?? "");
      const status = to ? "Simulated" : "Failed";
      counts[status]++;
      db.message_logs.push({
        id: uid("msg"), cycle_id: r.cycle_id, member_id: r.member_id, animal_id: r.id, channel: input.channel, template: input.template,
        recipient_phone: to ?? r.member?.phone ?? "", body, status, error: to ? null : "Invalid phone number", created_at: new Date().toISOString(),
      });
    }
    commit();
    const parts = Object.entries(counts).filter(([, v]) => v > 0).map(([k, v]) => `${v} ${k.toLowerCase()}`);
    return { ok: counts.Failed === 0, message: `Done: ${parts.join(", ")}.`, counts };
  },

  async addCooperative(_: ActionResult, fd: FormData): Promise<ActionResult> {
    const name = str(fd, "name");
    if (!name) return fail("Enter the cooperative's name.");
    if (db.cooperatives.some((c) => c.name.toLowerCase() === name.toLowerCase())) return fail("That cooperative already exists.");
    db.cooperatives.push({ id: uid("coop"), name, county: str(fd, "county") ?? "Garissa", contact_phone: str(fd, "contact_phone") });
    commit();
    return ok(`${name} added.`);
  },

  async createLogin(_: ActionResult, fd: FormData): Promise<ActionResult> {
    const email = str(fd, "email")?.toLowerCase();
    const password = str(fd, "password");
    const role = str(fd, "role") === "asalvest_admin" ? "asalvest_admin" : "cooperative_user";
    const coop = role === "cooperative_user" ? str(fd, "cooperative_id") : null;
    if (!email || !password) return fail("Email and a temporary password are required.");
    if (password.length < 8) return fail("Password must be at least 8 characters.");
    if (role === "cooperative_user" && !coop) return fail("Choose the cooperative this person works for.");
    if (db.people.some((p) => p.email === email)) return fail("A login with that email already exists.");
    db.people.push({ id: uid("u"), email, full_name: str(fd, "full_name"), role, cooperative_id: coop });
    commit();
    return ok(`Login created for ${email} (demo only – no real account is made).`);
  },

  async resetPassword(_: ActionResult, fd: FormData): Promise<ActionResult> {
    const password = str(fd, "password");
    if (!password || password.length < 8) return fail("New password must be at least 8 characters.");
    return ok("Password changed (demo only).");
  },
};

/** Keeps demo photos small so they fit in the browser's storage. */
async function shrinkPhoto(file: File): Promise<string> {
  const url = await new Promise<string>((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(String(r.result));
    r.onerror = rej;
    r.readAsDataURL(file);
  });
  try {
    const img = new Image();
    await new Promise((res, rej) => ((img.onload = res), (img.onerror = rej), (img.src = url)));
    const scale = Math.min(1, 480 / Math.max(img.width, img.height));
    const c = document.createElement("canvas");
    c.width = Math.round(img.width * scale);
    c.height = Math.round(img.height * scale);
    c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL("image/jpeg", 0.8);
  } catch {
    return url;
  }
}
