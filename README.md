# ASALvest – Feedlot Cycle Tracker

A web app for **ASALvest** (asalvest.co.ke) that replaces the `ASALvest_Cycle_Tracker.xlsx` spreadsheet. It works on phones and laptops and has two separate portals:

| Portal | Who | What they can do |
|---|---|---|
| **Cooperative portal** (`/coop`) | Cooperative staff | Register members and animals, see their own animals' status and weights, print member statements. They **cannot** see other cooperatives, ASALvest's cost ledger, budgets or messages. |
| **Admin portal** (`/admin`) | ASALvest team | Everything: cycle dashboard, cycle assumptions, animal register with biweekly weighing grid, vet/Takaful case files and audit trail, cycle costs, member payouts, bulk SMS/WhatsApp, six reports, and cooperative logins. |

Built with Next.js, Supabase (database + logins) and Tailwind CSS.

---

## Part 0 – See it right now with zero setup (Demo mode)

The app has a built-in **interactive demo** with sample Garissa data ("Cycle 1 — Garissa Pilot": 6 animals, costs, vet and Takaful records, 2 completed sales with the 70/30 split, and message history).

- **On Vercel without any settings:** import the repository in Vercel and click Deploy without adding environment variables. Because the Supabase keys are missing, every page opens the demo automatically.
- **On your computer:** `npm install` then `npm run dev`, open http://localhost:3000. If `.env.local` doesn't exist yet you land straight in the demo.
- **Once Supabase is connected:** the real login page shows a "Try the interactive demo" link, and the demo is always at `/demo/index.html`.

On the demo start screen, choose **Enter Cooperative Portal Demo (Garissa Coop A)** or **Enter ASALvest Admin Portal Demo**. A yellow bar at the top lets you switch between Coop A, Coop B and Admin at any time, or **Reset data**. Everything you type is saved only in your own browser, and no SMS or WhatsApp is ever sent from the demo.

The demo uses exactly the same screens and formulas as the real app. Only the place the data is kept is different (your browser instead of Supabase).

## Part 1 – Try it on your computer (about 20 minutes)

You need: a free [Supabase](https://supabase.com) account and [Node.js](https://nodejs.org) (the "LTS" version) installed on your computer.

1. **Download the code.** On the GitHub page of this repository click the green **Code** button → **Download ZIP**, and unzip it. (Or, if you use Git: `git clone https://github.com/Jmohamed2020/asalvest-app.git`.)
2. **Create the database.**
   1. In Supabase click **New project**. Pick a name (e.g. `asalvest`), a strong database password, and the region closest to Kenya (the closest is usually *Frankfurt* or *London*; check the list for anything nearer).
   2. When it is ready, open **SQL Editor → New query**.
   3. Open the file `supabase/migrations/20261213000000_asalvest_schema.sql` from the code in any text editor, copy **everything**, paste it into the SQL Editor and press **Run**. You should see "Success. No rows returned".
3. **Connect the app to the database.**
   1. In the code folder, make a copy of the file `.env.example` and name the copy `.env.local`.
   2. In Supabase go to **Project Settings → API Keys** (and **Data API** for the URL). Copy:
      - the **Project URL** into `NEXT_PUBLIC_SUPABASE_URL`
      - the **Publishable key** (or "anon" key) into `NEXT_PUBLIC_SUPABASE_ANON_KEY`
      - the **Secret key** (or "service_role" key) into `SUPABASE_SERVICE_ROLE_KEY`
   3. Save the file. Never share the secret key or put it on GitHub (the `.env.local` file is already excluded).
4. **Install and load the sample data.** Open a terminal (Mac: *Terminal*, Windows: *PowerShell*) in the code folder and run these, one at a time:
   ```
   npm install
   npm run seed
   ```
   This adds Garissa Coop A and B, two cycles, 10 sample animals (tag `G-001` Abdi Hassan, …), costs, vet and Takaful records, sales and payouts, so every screen and report has something to show.
5. **Start the app:**
   ```
   npm run dev
   ```
   Open http://localhost:3000 in your browser and log in:

   | Login | Email | Password |
   |---|---|---|
   | ASALvest admin | `admin@asalvest.co.ke` | `Asalvest2026!` |
   | Garissa Coop A staff | `coopa@asalvest.co.ke` | `Asalvest2026!` |
   | Garissa Coop B staff | `coopb@asalvest.co.ke` | `Asalvest2026!` |

   To stop the app press `Ctrl + C` in the terminal.

> **Starting fresh:** `npm run seed -- --reset` deletes ALL data in the app and reloads the samples. Do not run it once you have real data.

---

## Part 2 – Put it online (Vercel, free plan is fine)

1. Go to [vercel.com](https://vercel.com), sign in with your GitHub account, click **Add New → Project** and import **asalvest-app**.
2. Before clicking Deploy, open **Environment Variables** and add the same values you put in `.env.local`:
   `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `MESSAGING_MODE` (keep `mock` until you are ready), and any SMS/WhatsApp keys.
3. Click **Deploy**. After a minute or two you get a web address like `asalvest-app.vercel.app`. Share it with your team.
4. **Use your own domain (optional):** in Vercel open the project → **Settings → Domains** → add `app.asalvest.co.ke` and follow the instructions to add one DNS record at your domain provider.
5. **Before real use:**
   - Change the sample passwords (Admin portal → **Coops & Logins** → *Change password*), or delete the sample logins in Supabase → **Authentication**.
   - Keep the sample data out of your real records: the simplest way is to create a **second, empty Supabase project** for live use (run the schema file there, but not `npm run seed`), create your own admin login as shown below, and point Vercel at that project.
   - In Supabase → **Authentication → Sign In / Providers → Email**, turn **off** "Allow new users to sign up", so only people you create can log in.

### Creating your first real admin login (on an empty project)
1. Supabase → **Authentication → Users → Add user → Create new user**. Enter your email and a password, tick *Auto Confirm User*.
2. Supabase → **SQL Editor**, run (with your email):
   ```sql
   insert into public.profiles (id, email, full_name, role)
   select id, email, 'Your Name', 'asalvest_admin' from auth.users where email = 'you@asalvest.co.ke';
   ```
3. Log in to the app, then add cooperatives, staff logins and your first cycle from the admin portal.

---

## Part 3 – Turning on real SMS and WhatsApp

Out of the box the **SMS & WhatsApp** tab is in *Preview mode*: you can build, preview and "send" messages, and they are saved in the Communication History as **Simulated**, but nothing leaves the app.

To send for real, set `MESSAGING_MODE=live` and add keys (in `.env.local` and in Vercel → Settings → Environment Variables, then redeploy):

- **SMS – Africa's Talking:** create an account at africastalking.com, create an app, then set `AFRICASTALKING_USERNAME` (your app's username; `sandbox` for testing) and `AFRICASTALKING_API_KEY`. For a branded sender name like "ASALVEST", apply for a sender ID and set `AFRICASTALKING_SENDER_ID`.
- **WhatsApp – Meta Cloud API:** in Meta for Developers create a WhatsApp Business app and set `WHATSAPP_TOKEN` (a permanent system-user token) and `WHATSAPP_PHONE_NUMBER_ID`.
  Note: WhatsApp only allows free-text messages to people who messaged you in the last 24 hours. For bulk updates to everyone you need Meta-approved message templates; register the ASALvest templates in WhatsApp Manager first.
- **WhatsApp – Twilio (alternative):** set `WHATSAPP_PROVIDER=twilio`, `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_WHATSAPP_FROM` (e.g. `+14155238886`).

Each message shows up in the history as **Sent**, **Failed** (with the reason) or **Simulated**. Phone numbers like `0722 000 000` are converted to `+254722000000` automatically.

---

## How the numbers are calculated

All formulas live in one file, `lib/calc.ts`, and are checked by automatic tests (`npm test`) against the figures in the spreadsheet (e.g. tag G-001: 363 kg latest, +63 kg, 1.50 kg/day, KSh 100,914 projected; unit economics: KSh 98,750 investment, KSh 22,180 profit).

| Figure | Formula |
|---|---|
| Entry value | Entry weight × buy price per kg |
| Latest weight | Last biweekly weight typed in (or the final sale weight once sold); entry weight if none yet |
| Average daily gain (ADG) | (Latest weight − entry weight) ÷ days elapsed (day of the latest weighing, or days to sale) |
| Projected sale value | Latest weight × expected sale price per kg (carcass option: × dressing % × (1 − shrinkage %)) |
| Allocated costs | Total cycle costs ÷ active + sold animals (or by days on feed, if chosen on Cycle Assumptions). Animals that died carry no cost. |
| Gross profit | Sale price − entry value − allocated costs |
| Member / ASALvest share | If profit > 0: 70% / 30% (set per cycle). If profit ≤ 0: both 0 |
| Total payout to member | (Entry value − advance paid at entry) + member profit share |
| Mortality alert | Red when deaths ÷ animals registered is above 2% |

When a payout is ticked **Paid**, its figures are frozen so later cost entries cannot change money that has already been sent.

### Where the app differs from the spreadsheet (on purpose)
1. **ASALvest's share on a loss.** The spreadsheet set ASALvest share = profit − member share, so on a loss ASALvest's share went negative. The app follows the agreed rule: on a loss or break-even both shares are 0 (the member still gets the entry value back).
2. **Cost per head.** The spreadsheet divided costs by *all* animals registered. The app divides by *active + sold* animals (so the herd that reaches market carries the cost of a death), with an option to split by days on feed.
3. **Advance at entry.** The spreadsheet only had Y/N (Y = whole entry value already paid, so payout = profit share only). The app also records the advance amount and deducts exactly that. If "Yes" is ticked with no amount, it assumes the full entry value, which matches the spreadsheet.
4. **ADG.** The spreadsheet used (number of weighings × 14) days; the app uses the day of the latest weighing. These are identical when weights are entered in order, as the spreadsheet instructs. For sold animals the app uses the final sale weight and sale date.
5. **Projected herd value and profit** on the dashboard count only animals still on feed at their projected value, plus actual sale prices for sold animals and Takaful claims received. The spreadsheet projected every row, including sold and dead animals, at latest weight × expected price.
6. **Mortality provision %** is used in the Unit Economics planning card, exactly as in the spreadsheet; it is not deducted from member payouts (the spreadsheet didn't either).

---

## For developers

- `supabase/migrations/…_asalvest_schema.sql` – tables, Row-Level Security, audit-trail triggers, the `member_statement` function, photo storage bucket
- `lib/calc.ts` – every business formula; `tests/calc.test.ts` – checks against the spreadsheet
- `lib/messaging.ts` – Africa's Talking / WhatsApp Cloud / Twilio connector with mock mode; `lib/templates.ts` – the 4 templates
- `app/coop/*` cooperative portal, `app/admin/*` admin portal, `proxy.ts` role-based routing
- `scripts/seed.ts` – sample data for Supabase
- `views/` – the screens, shared by the real app (`app/`) and the demo
- `demo/` – the zero-config demo: browser data store (`demo/store.ts`), sample data (`demo/data.ts`), and a Vite build (`npm run build:demo`) that writes one self-contained file to `public/demo/index.html`. `lib/demo-mode.ts` decides when the app falls back to it.

Commands: `npm run dev`, `npm run build`, `npm test`, `npm run typecheck`, `npm run seed`.
Local Supabase (optional, needs Docker): `npx supabase start`, then use the URL/keys it prints.
