/**
 * Every change to ASALvest data is one "command". A command takes the current
 * data and returns the new data, so the live app (Supabase) and the browser
 * sandbox share exactly the same rules and checks.
 */
import type { Animal, Breed, Category, CostSource, Dataset, Allocation, MessageLog, Settings, Member } from "./types";
import { BREEDS, CATEGORIES, COST_SOURCES, STAYS, BASELINE_COST_ITEMS, emptyDataset } from "./types";
import { costsByAnimal, maxAdvance, num, phoneKey, newPin, settingsOf, daysBetween } from "./compute";

export class CommandError extends Error {}

export interface Ctx {
  today: string; // YYYY-MM-DD, Nairobi
  now: string; // ISO timestamp
  newId: () => string;
  rand?: () => number;
}

export interface BatchInput {
  member_id?: string | null; // existing member, or blank for a new one
  full_name: string;
  national_id?: string | null;
  phone: string;
  town?: string | null;
  county?: string | null;
  coop_name?: string | null;
  categories: Category[];
  breed: Breed;
  stay_days: number;
  entry_date: string;
  animals: { tag: string; entry_weight: number; entry_value: number; takaful_status: "Active" | "Inactive"; advance_paid: boolean }[];
}

export type Command =
  | { type: "registerBatch"; input: BatchInput }
  | { type: "updateMember"; id: string; patch: Partial<Pick<Member, "full_name" | "national_id" | "phone" | "town" | "county" | "coop_name" | "categories">> }
  | { type: "newPin"; member_id: string }
  | { type: "updateCostItem"; id: string; patch: { rate_per_day?: number; allocation?: Allocation; name?: string; source?: CostSource } }
  | { type: "resetCostItems" }
  | { type: "addExpense"; input: { expense_date: string; category: string; description: string; amount: number; source: CostSource; allocation: Allocation; animal_id?: string | null; ref?: string | null } }
  | { type: "deleteExpense"; id: string }
  | { type: "setFeed"; log_date: string; done: boolean; notes?: string | null }
  | { type: "setCare"; animal_id: string; kind: "vaccine" | "dip"; item: string; done: boolean; done_on?: string }
  | { type: "saveWeight"; animal_id: string; day: number; weight_kg: number | null; verified: boolean }
  | { type: "updateAnimal"; id: string; patch: { takaful_status?: "Active" | "Inactive"; status?: "Active" | "Died"; exit_date?: string | null; notes?: string | null } }
  | { type: "settleSale"; input: { animal_id: string; sell_price: number; mpesa_ref?: string | null; sale_date: string; sale_weight?: number | null } }
  | { type: "undoSale"; animal_id: string }
  | { type: "updateSettings"; patch: Partial<Omit<Settings, "id">> }
  | { type: "logMessages"; entries: Omit<MessageLog, "id" | "created_at">[] }
  | { type: "replaceAll"; data: Dataset }
  | { type: "clearAll" };

export interface CommandResult {
  ds: Dataset;
  message: string;
  data?: Record<string, unknown>;
}

const clean = (s: unknown) => String(s ?? "").trim();
const orNull = (s: unknown) => clean(s) || null;
const fail = (msg: string): never => {
  throw new CommandError(msg);
};
const isDate = (d: string) => /^\d{4}-\d{2}-\d{2}$/.test(d);

export function runCommand(input: Dataset, cmd: Command, ctx: Ctx): CommandResult {
  const ds: Dataset = structuredClone(input);
  const animal = (id: string) => ds.animals.find((a) => a.id === id) ?? fail("That animal was not found.");

  switch (cmd.type) {
    case "registerBatch": {
      const b = cmd.input;
      const name = clean(b.full_name);
      const phone = clean(b.phone);
      if (!name) fail("Enter the owner's name.");
      if (phoneKey(phone).length < 9) fail("Enter a valid M-Pesa phone number (e.g. 0722 123 456).");
      if (!BREEDS.includes(b.breed)) fail("Choose a breed.");
      if (!(STAYS as readonly number[]).includes(Number(b.stay_days))) fail("Choose a feedlot stay of 90 or 120 days.");
      if (!isDate(b.entry_date)) fail("Enter the entry date.");
      if (b.entry_date > ctx.today) fail("The entry date cannot be in the future.");
      const n = b.animals.length;
      if (n < 1 || n > 20) fail("A batch must have between 1 and 20 animals.");
      const cats = (b.categories ?? []).filter((c) => CATEGORIES.includes(c));
      const s = settingsOf(ds);

      const tags = b.animals.map((a) => clean(a.tag).toUpperCase());
      tags.forEach((t, i) => {
        if (!t) fail(`Animal ${i + 1}: enter the ear tag number.`);
        if (tags.indexOf(t) !== i) fail(`Tag ${t} is entered twice in this batch.`);
        if (ds.animals.some((a) => a.tag.toUpperCase() === t)) fail(`Tag ${t} is already registered.`);
      });
      b.animals.forEach((a, i) => {
        if (!(num(a.entry_weight) > 0)) fail(`Animal ${i + 1} (${tags[i]}): enter the entry weight.`);
        if (!(num(a.entry_value) > 0)) fail(`Animal ${i + 1} (${tags[i]}): enter the entry price value.`);
      });

      // Find or create the member (matched by the id chosen, or by phone number).
      let member = b.member_id ? ds.members.find((m) => m.id === b.member_id) : ds.members.find((m) => phoneKey(m.phone) === phoneKey(phone));
      const details = {
        full_name: name, national_id: orNull(b.national_id), phone, town: orNull(b.town),
        county: clean(b.county) || "Garissa", coop_name: orNull(b.coop_name), categories: cats,
      };
      const isNew = !member;
      if (member) Object.assign(member, details);
      else {
        if (ds.members.some((m) => m.national_id && details.national_id && m.national_id === details.national_id))
          fail("Another member already uses that National / Member ID.");
        member = { id: ctx.newId(), ...details, pin: newPin(ds.members.map((m) => m.pin), ctx.rand), created_at: ctx.now };
        ds.members.push(member);
      }
      const batch_id = ctx.newId();
      for (let i = 0; i < n; i++) {
        const a = b.animals[i];
        const value = Math.round(num(a.entry_value));
        ds.animals.push({
          id: ctx.newId(), member_id: member.id, batch_id, tag: tags[i], breed: b.breed, stay_days: Number(b.stay_days),
          entry_date: b.entry_date, entry_weight: num(a.entry_weight), entry_value: value,
          takaful_status: a.takaful_status === "Inactive" ? "Inactive" : "Active",
          advance_paid: !!a.advance_paid, advance_amount: a.advance_paid ? maxAdvance(value, s.advance_cap_pct) : 0,
          status: "Active", exit_date: null, notes: null, created_at: ctx.now,
        });
      }
      return {
        ds,
        message: `Registered ${n} ${n === 1 ? "animal" : "animals"} for ${member.full_name}.`,
        data: { member_id: member.id, pin: member.pin, tags, isNew },
      };
    }

    case "updateMember": {
      const m = ds.members.find((x) => x.id === cmd.id) ?? fail("Member not found.");
      const p = cmd.patch;
      if (p.full_name !== undefined && !clean(p.full_name)) fail("Name cannot be blank.");
      if (p.phone !== undefined && phoneKey(p.phone).length < 9) fail("Enter a valid phone number.");
      Object.assign(m, p);
      return { ds, message: "Member updated." };
    }

    case "newPin": {
      const m = ds.members.find((x) => x.id === cmd.member_id) ?? fail("Member not found.");
      m.pin = newPin(ds.members.map((x) => x.pin), ctx.rand);
      return { ds, message: `New PIN for ${m.full_name}: ${m.pin}`, data: { pin: m.pin } };
    }

    case "updateCostItem": {
      const it = ds.cost_items.find((c) => c.id === cmd.id) ?? fail("Cost item not found.");
      const p = cmd.patch;
      if (p.rate_per_day !== undefined) {
        if (!Number.isFinite(p.rate_per_day) || p.rate_per_day < 0) fail("Rate must be zero or more.");
        it.rate_per_day = p.rate_per_day;
      }
      if (p.allocation) it.allocation = p.allocation === "shared" ? "shared" : "individual";
      if (p.name !== undefined && clean(p.name)) it.name = clean(p.name);
      if (p.source && COST_SOURCES.includes(p.source)) it.source = p.source;
      return { ds, message: `${it.name} updated.` };
    }

    case "resetCostItems": {
      ds.cost_items = BASELINE_COST_ITEMS.map((c, i) => ({ ...c, id: ds.cost_items[i]?.id ?? ctx.newId() }));
      return { ds, message: "Cost schedule reset to the KSh 300/day baseline." };
    }

    case "addExpense": {
      const e = cmd.input;
      if (!clean(e.description)) fail("Describe the expense.");
      if (!(num(e.amount) > 0)) fail("Enter an amount above zero.");
      if (!isDate(e.expense_date)) fail("Enter the expense date.");
      if (e.allocation === "individual") {
        const a = ds.animals.find((x) => x.id === e.animal_id) ?? fail("Choose which animal this expense is for.");
        if (a.status === "Sold") fail(`${a.tag} is already sold and settled. Undo the sale first to add costs.`);
      }
      ds.expenses.push({
        id: ctx.newId(), expense_date: e.expense_date, category: clean(e.category) || "Other", description: clean(e.description),
        amount: num(e.amount), source: COST_SOURCES.includes(e.source) ? e.source : "Outside Cash",
        allocation: e.allocation === "individual" ? "individual" : "shared",
        animal_id: e.allocation === "individual" ? e.animal_id ?? null : null, ref: orNull(e.ref), created_at: ctx.now,
      });
      return { ds, message: "Expense logged." };
    }

    case "deleteExpense": {
      ds.expenses = ds.expenses.filter((e) => e.id !== cmd.id);
      return { ds, message: "Expense deleted." };
    }

    case "setFeed": {
      if (!isDate(cmd.log_date)) fail("Invalid date.");
      const f = ds.feed_logs.find((x) => x.log_date === cmd.log_date);
      if (f) Object.assign(f, { done: cmd.done, notes: cmd.notes === undefined ? f.notes : orNull(cmd.notes) });
      else ds.feed_logs.push({ id: ctx.newId(), log_date: cmd.log_date, done: cmd.done, notes: orNull(cmd.notes) });
      return { ds, message: "Feeding log saved." };
    }

    case "setCare": {
      animal(cmd.animal_id);
      ds.care_checks = ds.care_checks.filter((c) => !(c.animal_id === cmd.animal_id && c.kind === cmd.kind && c.item === cmd.item));
      if (cmd.done) ds.care_checks.push({ id: ctx.newId(), animal_id: cmd.animal_id, kind: cmd.kind, item: cmd.item, done_on: cmd.done_on ?? ctx.today });
      return { ds, message: "Saved." };
    }

    case "saveWeight": {
      const a = animal(cmd.animal_id);
      const existing = ds.weight_logs.find((w) => w.animal_id === a.id && w.day === cmd.day);
      if (cmd.weight_kg == null || !(cmd.weight_kg > 0)) {
        ds.weight_logs = ds.weight_logs.filter((w) => w !== existing);
        return { ds, message: "Weight cleared." };
      }
      if (cmd.weight_kg > 1500) fail("That weight looks wrong (over 1,500 kg).");
      if (existing) Object.assign(existing, { weight_kg: cmd.weight_kg, verified: cmd.verified, recorded_on: ctx.today });
      else ds.weight_logs.push({ id: ctx.newId(), animal_id: a.id, day: cmd.day, weight_kg: cmd.weight_kg, verified: cmd.verified, recorded_on: ctx.today });
      return { ds, message: `Day ${cmd.day} weight saved for ${a.tag}.` };
    }

    case "updateAnimal": {
      const a = animal(cmd.id);
      const p = cmd.patch;
      if (p.takaful_status) a.takaful_status = p.takaful_status;
      if (p.notes !== undefined) a.notes = orNull(p.notes);
      if (p.status) {
        if (a.status === "Sold") fail(`${a.tag} is sold. Undo the sale first.`);
        if (p.status === "Died") {
          a.status = "Died";
          a.exit_date = p.exit_date && isDate(p.exit_date) ? p.exit_date : ctx.today;
          if (a.exit_date < a.entry_date) fail("Date of death cannot be before the entry date.");
        } else {
          a.status = "Active";
          a.exit_date = null;
        }
      }
      return { ds, message: `${a.tag} updated.` };
    }

    case "settleSale": {
      const i = cmd.input;
      const a = animal(i.animal_id);
      if (a.status !== "Active") fail(`${a.tag} is not active (status: ${a.status}).`);
      if (!(num(i.sell_price) > 0)) fail("Enter the actual sell price.");
      if (!isDate(i.sale_date)) fail("Enter the sale date.");
      if (i.sale_date < a.entry_date) fail("Sale date cannot be before the entry date.");
      if (i.sale_date > ctx.today) fail("Sale date cannot be in the future.");
      a.status = "Sold";
      a.exit_date = i.sale_date;
      const cost = costsByAnimal(ds, ctx.today).get(a.id)!;
      ds.sales.push({
        id: ctx.newId(), animal_id: a.id, sale_date: i.sale_date, sale_weight: num(i.sale_weight) > 0 ? num(i.sale_weight) : null,
        sell_price: num(i.sell_price), mpesa_ref: orNull(i.mpesa_ref)?.toUpperCase() ?? null,
        feedlot_expense: cost.total, breakdown: cost.lines, created_at: ctx.now,
      });
      return { ds, message: `${a.tag} sold and settled after ${daysBetween(a.entry_date, i.sale_date)} days.` };
    }

    case "undoSale": {
      const a = animal(cmd.animal_id);
      ds.sales = ds.sales.filter((s) => s.animal_id !== a.id);
      a.status = "Active";
      a.exit_date = null;
      return { ds, message: `Sale of ${a.tag} undone. It is active again.` };
    }

    case "updateSettings": {
      const s = settingsOf(ds);
      const p = cmd.patch;
      const check = (v: number | undefined, lo: number, hi: number, label: string) => {
        if (v !== undefined && !(Number.isFinite(v) && v >= lo && v <= hi)) fail(`${label} must be between ${lo} and ${hi}.`);
      };
      check(p.exit_price_per_kg, 1, 100000, "Exit price per kg");
      check(p.adg_assumption, 0, 5, "Daily gain");
      check(p.member_share_pct, 0, 1, "Member share");
      check(p.advance_cap_pct, 0, 1, "Advance cap");
      Object.assign(s, p);
      return { ds, message: "Settings saved." };
    }

    case "logMessages": {
      for (const e of cmd.entries) ds.message_logs.push({ ...e, id: ctx.newId(), created_at: ctx.now });
      return { ds, message: `${cmd.entries.length} messages logged.` };
    }

    case "replaceAll":
      return { ds: structuredClone(cmd.data), message: "Sample data loaded." };

    case "clearAll":
      return { ds: emptyDataset(), message: "All data cleared. You are starting blank." };
  }
}

export type { Animal };
