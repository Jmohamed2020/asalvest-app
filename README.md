# ASALvest – Feedlot Platform

A web app for **ASALvest** (asalvest.co.ke), the livestock fattening programme in Garissa. It works on phones and laptops.

Cooperatives collect intake details on paper and hand them to ASALvest. ASALvest staff enter everything in **one admin portal**. Members can check their own animals in a **read-only member view**.

| Part | Who | What it does |
|---|---|---|
| **ASALvest Admin Portal** (`/admin`) | ASALvest team (email + password) | The 5 modules below |
| **Member Read-Only View** (`/member`) | Livestock owners | Log in with **phone + ear tag** or **phone + 4-digit SMS PIN**. They see feeding, weights, vaccines, dipping, Takaful and their estimated or settled payout. They see only their own animals and cannot change anything. |

**The 5 admin modules**
1. **At-Entry Registration.** One batch per owner: owner details and category (Youth, Women, Livestock Trader, Livestock Keeper), 1–20 animals, one breed and one stay (90 or 120 days) per batch. Each animal row has tag, entry weight, entry price value, Takaful, and an advance (Yes/No, capped at 50% of value). The app works out the value per kg and estimated exit weight, and gives new members an SMS PIN.
2. **Inside the Feedlot.** This module has four parts:
   - the editable 10-item cost schedule (KSh 300/day baseline), where every item can be *Shared* or *Individual*
   - extra expenses
   - daily feeding, vaccines, dipping, and biweekly weights with Verified ticks
   - the Live Payout Estimator
3. **Sale & 70/30 Settlement.** Records the actual sell price and M-Pesa ref. It shows an itemised feedlot cost, profit, profit %, the 70/30 split, net cash payout, and the "What if they had sold at entry?" card.
4. **Reports.** Print/PDF and CSV for: Consolidated Member Statement, P&L, Cost Analysis, Herd & Takaful, and Cohort & Gender/Youth Impact.
5. **CRM & Bulk SMS.** Filter members, write a message with `{name} {tag} {weight} {gain} {est_payout} {pin}`, preview, send and log.

Built with Next.js, Supabase (database + logins) and Tailwind CSS.

---

## Part 0 – The interactive sandbox (zero setup)

If the Supabase keys are missing, every page opens the **sandbox**. This is the full app running in your browser with Garissa sample data:
- 3 members (Abdi Hassan, Halima Abdullahi, Mohamed Noor)
- 6 animals: 4 active, 2 sold
- weights, feeding, vaccine and dipping records, extra expenses

The header has:
- **Portal switcher**: ASALvest Admin Portal ↔ Member Read-Only View. The member login page lists the sample phone numbers and PINs.
- **Load Dummy Data**: replaces everything with the sample. It asks you to confirm first.
- **Clear All Data (Start Blank)**: wipes everything so you can test from zero. It asks you to confirm first.

Everything you type is saved only in your own browser. No SMS is ever sent from the sandbox.

- **On Vercel without settings:** import the repository and click Deploy without environment variables.
- **On your computer:** `npm install`, then `npm run dev`, then open http://localhost:3000.
- **Once Supabase is connected:** the sandbox is still at `/demo/index.html`. The Load/Clear buttons exist only in the sandbox and never touch the real database.

## Part 1 – Run it with a real database (about 20 minutes)

You need a free [Supabase](https://supabase.com) account and [Node.js](https://nodejs.org) (LTS).

1. **Download the code.** On GitHub, click **Code** and then **Download ZIP**. Or run `git clone https://github.com/Jmohamed2020/asalvest-app.git`.
2. **Create the database.**
   - In Supabase, click **New project** and pick the region closest to Kenya.
   - Open **SQL Editor** and then **New query**.
   - Paste **everything** from `supabase/migrations/20261213100000_asalvest_v2.sql` and press **Run**.
3. **Connect the app.**
   - Copy `.env.example` to `.env.local`.
   - From Supabase **Project Settings → API Keys / Data API**, fill in `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` (Publishable key) and `SUPABASE_SERVICE_ROLE_KEY` (Secret key).
   - Set `MEMBER_SESSION_SECRET` to any long random text.
   - Never share the secret key.
4. **Create your admin login and (optionally) sample data:**
   ```
   npm install
   npm run seed -- --sample
   ```
   This creates `admin@asalvest.co.ke` / `Asalvest2026!`. You can change these with `ADMIN_EMAIL` and `SEED_PASSWORD`. To get only the login with no sample data, use `npm run seed`. To wipe all members and animals and reload the sample, use `npm run seed -- --reset --sample`.
5. Run `npm run dev` and open http://localhost:3000. Admins sign in at `/login`. Members go to `/member`.

## Part 2 – Put it online (Vercel)

1. On [vercel.com](https://vercel.com), go to **Add New → Project** and import **asalvest-app**.
2. Add the same environment variables as in `.env.local` (keep `MESSAGING_MODE=mock` until ready), then click **Deploy**.
3. Optional custom domain: go to **Settings → Domains** and add `app.asalvest.co.ke`.
4. Before real use:
   - Use a fresh Supabase project without `--sample` (or run `--reset` without `--sample`).
   - Change the admin password in Supabase → **Authentication**.
   - Turn **off** "Allow new users to sign up" under Authentication → Sign In / Providers → Email.

**More admin logins:**
1. In Supabase, go to **Authentication → Users → Add user** and tick *Auto Confirm*.
2. Then run this in the SQL Editor:
   ```sql
   insert into public.profiles (id, email, full_name, role)
   select id, email, 'Their Name', 'asalvest_admin' from auth.users where email = 'them@asalvest.co.ke';
   ```

## Part 3 – Real SMS / WhatsApp

Set `MESSAGING_MODE=live` and add your keys (in `.env.local` and in Vercel, then redeploy):

- **SMS (Africa's Talking):** set `AFRICASTALKING_USERNAME` and `AFRICASTALKING_API_KEY`. `AFRICASTALKING_SENDER_ID` is optional.
- **WhatsApp (Meta Cloud):** set `WHATSAPP_TOKEN` and `WHATSAPP_PHONE_NUMBER_ID`. Bulk messages need Meta-approved templates.
- **WhatsApp (Twilio):** set `WHATSAPP_PROVIDER=twilio` and the three `TWILIO_*` keys.

Every message is logged as **Sent**, **Failed** (with the reason) or **Simulated**. Numbers like `0722 000 000` become `+254722000000`.

---

## How the numbers are calculated

All formulas are in `lib/domain/compute.ts` and are checked by `npm test`.

| Figure | Formula |
|---|---|
| Live weight value per kg | Entry price value ÷ entry weight |
| Estimated exit weight (at intake) | Entry weight + 0.90 kg × stay days (0.90 is editable in Settings) |
| Advance | Up to 50% of entry price value (cap editable in Settings) |
| Individual cost item | KSh/day × days on feed |
| Shared cost item | The KSh/day is for the **whole herd**, split equally among the animals on feed each day |
| Extra expense | *Individual*: charged to the chosen animal. *Shared*: split among the animals on feed on that date |
| Projected exit weight | Latest weight + 0.90 × days left in the stay |
| Projected cost | Cost so far + today's daily cost × days left |
| Projected sale | Projected exit weight × exit price (KSh 238/kg, editable) |
| Profit | Sell price − (entry price value + total feedlot expense) |
| Profit % | Profit ÷ (entry price value + total feedlot expense) |
| Member / ASALvest share | If profit > 0: 70% / 30%. If profit ≤ 0: both 0 (ASALvest absorbs the loss) |
| Net cash payout due | (Entry price value − advance paid) + member 70% |
| What-if gain | (Advance + net payout) − entry price value, i.e. the member's 70% share. Uplift % = gain ÷ entry value |

When a sale is settled, its feedlot cost and itemised breakdown are **frozen**. Changing rates later does not change money already paid. A mistaken sale can be undone in Module 3.

**Note for goats and sheep:** the cost schedule is per head, based on cattle (KSh 300/day). For a batch of goats or sheep, lower the rates, or log their real costs as individual extra expenses.

---

## For developers

- `lib/domain/` holds all business logic. It is pure TypeScript and shared by the live site and the sandbox:
  - `types.ts`: the data model
  - `compute.ts`: the formulas
  - `commands.ts`: every change, as one command with validation
  - `member-view.ts`: what a member may see
  - `sample.ts`: Garissa sample data
- `ui/`: the screens.
  - `ui/admin/*` has the 5 modules and Settings, and `ui/member/*` has the member view.
  - `ui/live.tsx` connects the screens to Supabase through server actions (`app/admin/actions.ts`, `app/member/actions.ts`).
  - `ui/sandbox-app.tsx` connects them to localStorage.
- `lib/server/store.ts`: loads the data from Supabase and saves only the rows a command changed.
- `lib/server/member-session.ts`: the signed, httpOnly member login cookie. Wrong PINs are limited to 5 tries per 15 minutes per phone.
- `supabase/migrations/…_asalvest_v2.sql`:
  - tables and an audit trail
  - Row-Level Security: only admins can read or write, and members never touch the database directly
- `demo/`: the Vite build (`npm run build:demo`). It writes the sandbox as one file to `public/demo/index.html`. `lib/demo-mode.ts` decides when to use it.

Commands: `npm run dev`, `npm run build`, `npm test`, `npm run typecheck`, `npm run seed`.
Local Supabase (needs Docker): `npx supabase start`, then `npx supabase db reset`.
