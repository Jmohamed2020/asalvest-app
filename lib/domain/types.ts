/**
 * ASALvest data model (v2 – streamlined workflow).
 * The same shapes are used for the Supabase tables and for the browser sandbox.
 */

export const BREEDS = ["Somali Boran", "Orma Boran", "Surqo", "Galla Goat", "Black Head Persian Sheep"] as const;
export const STAYS = [90, 120] as const;
export const CATEGORIES = ["Youth", "Women", "Livestock Trader", "Livestock Keeper"] as const;
export const COST_SOURCES = ["Outside Cash", "Internal / On-Farm", "Internal / Cash", "Reserve"] as const;
export const EXPENSE_CATEGORIES = ["Feed", "Vaccines & Vet", "Water", "Transport", "Labor", "Insurance", "Fees & Permits", "Other"] as const;

export type Breed = (typeof BREEDS)[number];
export type Category = (typeof CATEGORIES)[number];
export type CostSource = (typeof COST_SOURCES)[number];
export type Allocation = "shared" | "individual";
export type AnimalStatus = "Active" | "Sold" | "Died";

export interface Settings {
  id: number; // always 1
  exit_price_per_kg: number; // KSh per kg live-weight equivalent
  adg_assumption: number; // kg/day used for estimated exit weight
  member_share_pct: number; // 0.70
  advance_cap_pct: number; // 0.50
  vaccine_schedule: { key: string; label: string; day: number }[];
}

export interface Member {
  id: string;
  full_name: string;
  national_id: string | null;
  phone: string;
  town: string | null;
  county: string;
  coop_name: string | null;
  categories: Category[];
  pin: string;
  created_at: string;
}

export interface Animal {
  id: string;
  member_id: string;
  batch_id: string;
  tag: string;
  breed: Breed;
  stay_days: number;
  entry_date: string;
  entry_weight: number;
  entry_value: number;
  takaful_status: "Active" | "Inactive";
  advance_paid: boolean;
  advance_amount: number;
  status: AnimalStatus;
  exit_date: string | null;
  notes: string | null;
  created_at: string;
}

export interface WeightLog {
  id: string;
  animal_id: string;
  day: number;
  weight_kg: number;
  verified: boolean;
  recorded_on: string;
}

/** A ticked vaccine (kind "vaccine", item = schedule key) or monthly dip/spray (kind "dip", item = "1","2",...). */
export interface CareCheck {
  id: string;
  animal_id: string;
  kind: "vaccine" | "dip";
  item: string;
  done_on: string;
}

export interface FeedLog {
  id: string;
  log_date: string;
  done: boolean;
  notes: string | null;
}

export interface CostItem {
  id: string;
  name: string;
  rate_per_day: number;
  source: CostSource;
  allocation: Allocation;
  sort: number;
}

export interface Expense {
  id: string;
  expense_date: string;
  category: string;
  description: string;
  amount: number;
  source: CostSource;
  allocation: Allocation;
  animal_id: string | null;
  ref: string | null;
  created_at: string;
}

export interface CostLine {
  label: string;
  source: CostSource;
  amount: number;
}

export interface Sale {
  id: string;
  animal_id: string;
  sale_date: string;
  sale_weight: number | null;
  sell_price: number;
  mpesa_ref: string | null;
  feedlot_expense: number; // frozen at sale
  breakdown: CostLine[]; // frozen at sale
  created_at: string;
}

export interface MessageLog {
  id: string;
  member_id: string;
  animal_id: string | null;
  channel: "sms" | "whatsapp";
  template: string;
  recipient_phone: string;
  body: string;
  status: "Sent" | "Failed" | "Simulated";
  error: string | null;
  created_at: string;
}

export interface Dataset {
  settings: Settings[];
  members: Member[];
  animals: Animal[];
  weight_logs: WeightLog[];
  care_checks: CareCheck[];
  feed_logs: FeedLog[];
  cost_items: CostItem[];
  expenses: Expense[];
  sales: Sale[];
  message_logs: MessageLog[];
}

export const TABLES = ["settings", "members", "animals", "weight_logs", "care_checks", "feed_logs", "cost_items", "expenses", "sales", "message_logs"] as const;
export type TableName = (typeof TABLES)[number];

export const WEIGH_DAYS_90 = [14, 28, 42, 56, 70, 84];
export const WEIGH_DAYS_120 = [14, 28, 42, 56, 70, 84, 98, 112, 120];
export const weighDays = (stay: number) => (stay >= 120 ? WEIGH_DAYS_120 : WEIGH_DAYS_90);
export const dipMonths = (stay: number) => Array.from({ length: Math.ceil(stay / 30) }, (_, i) => i + 1);

export const DEFAULT_SETTINGS: Settings = {
  id: 1,
  exit_price_per_kg: 238,
  adg_assumption: 0.9,
  member_share_pct: 0.7,
  advance_cap_pct: 0.5,
  vaccine_schedule: [
    { key: "fmd-lsd", label: "FMD + Lumpy Skin vaccine", day: 0 },
    { key: "deworm-1", label: "Deworming at entry", day: 0 },
    { key: "bq-anthrax", label: "Blackquarter / Anthrax vaccine", day: 21 },
    { key: "deworm-2", label: "Deworming booster", day: 45 },
  ],
};

/** ASALvest's baseline schedule: KES 300 per head per day (27,000 for 90 days, 36,000 for 120). */
export const BASELINE_COST_ITEMS: Omit<CostItem, "id">[] = [
  { name: "Purchased Protein Supplement", rate_per_day: 72, source: "Outside Cash", allocation: "individual", sort: 1 },
  { name: "Purchased Beef Minerals & Salt", rate_per_day: 28, source: "Outside Cash", allocation: "individual", sort: 2 },
  { name: "Farm-Grown Fodder (Energy & Fiber)", rate_per_day: 75, source: "Internal / On-Farm", allocation: "individual", sort: 3 },
  { name: "Farm Labor, Water & Pen Maintenance", rate_per_day: 35, source: "Internal / Cash", allocation: "individual", sort: 4 },
  { name: "Vaccines, Deworming & Tick Control", rate_per_day: 15, source: "Outside Cash", allocation: "individual", sort: 5 },
  { name: "Transportation (In & Out)", rate_per_day: 25, source: "Outside Cash", allocation: "individual", sort: 6 },
  { name: "Livestock Insurance (120 Days)", rate_per_day: 14, source: "Outside Cash", allocation: "individual", sort: 7 },
  { name: "County Cess & Movement Permits", rate_per_day: 4, source: "Outside Cash", allocation: "individual", sort: 8 },
  { name: "Miscellaneous & Contingency", rate_per_day: 12, source: "Outside Cash", allocation: "individual", sort: 9 },
  { name: "Buffer / Variance Margin", rate_per_day: 20, source: "Reserve", allocation: "individual", sort: 10 },
];

export function emptyDataset(): Dataset {
  return {
    settings: [structuredClone(DEFAULT_SETTINGS)],
    members: [], animals: [], weight_logs: [], care_checks: [], feed_logs: [],
    cost_items: BASELINE_COST_ITEMS.map((c, i) => ({ ...c, id: `cost-${i + 1}` })),
    expenses: [], sales: [], message_logs: [],
  };
}
