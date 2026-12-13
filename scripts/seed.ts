/**
 * Sets up the live database:
 *   - creates the first ASALvest admin login (ADMIN_EMAIL / SEED_PASSWORD)
 *   - with --sample: loads the Garissa sample data (3 members, 6 animals)
 *   - with --reset:  DELETES all members, animals, logs and sales first
 *
 *   npm run seed                       (admin login only)
 *   npm run seed -- --sample           (admin login + sample data, empty database only)
 *   npm run seed -- --reset --sample   (wipe, then sample data)
 *
 * Needs NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env.local
 */
import { config } from "dotenv";
import { createClient } from "@supabase/supabase-js";
import { loadDataset, saveDiff } from "../lib/server/store";
import { sampleDataset } from "../lib/domain/sample";
import { nairobiToday } from "../lib/domain/compute";

config({ path: ".env.local" });
config();

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) {
  console.error("✗ Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY. Copy .env.example to .env.local and fill them in.");
  process.exit(1);
}
const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
const EMAIL = process.env.ADMIN_EMAIL || "admin@asalvest.co.ke";
const PASSWORD = process.env.SEED_PASSWORD || "Asalvest2026!";
const reset = process.argv.includes("--reset");
const sample = process.argv.includes("--sample");

async function main() {
  const { data: list } = await db.auth.admin.listUsers({ perPage: 1000 });
  let user = list?.users.find((u) => u.email === EMAIL);
  if (!user) {
    const { data, error } = await db.auth.admin.createUser({ email: EMAIL, password: PASSWORD, email_confirm: true, user_metadata: { full_name: "ASALvest Admin" } });
    if (error) throw new Error(`create admin: ${error.message}`);
    user = data.user!;
    console.log(`✓ Admin login created: ${EMAIL} / ${PASSWORD}  (change this password after first login)`);
  } else console.log(`✓ Admin login exists: ${EMAIL}`);
  const { error } = await db.from("profiles").upsert({ id: user.id, full_name: "ASALvest Admin", email: EMAIL, role: "asalvest_admin" });
  if (error) throw new Error(`profile: ${error.message}`);

  if (reset) {
    console.log("Deleting members, animals, logs, expenses and sales…");
    for (const t of ["message_logs", "sales", "expenses", "care_checks", "weight_logs", "feed_logs", "animals", "members"]) {
      const { error: e } = await db.from(t).delete().not("id", "is", null);
      if (e) throw new Error(`clear ${t}: ${e.message}`);
    }
  }
  if (sample) {
    const before = await loadDataset(db);
    if (before.animals.length && !reset) {
      console.log("The database already has animals, so the sample was not loaded. Use --reset --sample to wipe and reload.");
      return;
    }
    await saveDiff(db, before, sampleDataset(nairobiToday()));
    console.log("✓ Garissa sample data loaded (3 members, 6 animals).");
  }
}

main().catch((e) => {
  console.error("✗", e instanceof Error ? e.message : e);
  process.exit(1);
});
