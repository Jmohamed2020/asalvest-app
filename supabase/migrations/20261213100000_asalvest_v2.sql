-- ASALvest v2: one admin portal + read-only member view.
-- Cooperatives hand in paper intake forms; ASALvest staff enter everything.
-- Only ASALvest admins can read or change data. Members see their own animals
-- through the app server (phone + ear tag, or phone + SMS PIN), never directly.

-- ---------- staff logins ----------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text,
  email text,
  role text not null default 'asalvest_admin' check (role in ('asalvest_admin')),
  created_at timestamptz not null default now()
);

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'asalvest_admin');
$$;

-- ---------- data ----------
create table public.settings (
  id int primary key default 1 check (id = 1),
  exit_price_per_kg numeric not null default 238,
  adg_assumption numeric not null default 0.9,
  member_share_pct numeric not null default 0.7 check (member_share_pct between 0 and 1),
  advance_cap_pct numeric not null default 0.5 check (advance_cap_pct between 0 and 1),
  vaccine_schedule jsonb not null default '[]'
);

create table public.members (
  id text primary key,
  full_name text not null,
  national_id text,
  phone text not null,
  town text,
  county text not null default 'Garissa',
  coop_name text,
  categories text[] not null default '{}',
  pin text not null check (pin ~ '^\d{4}$'),
  created_at timestamptz not null default now()
);

create table public.animals (
  id text primary key,
  member_id text not null references public.members (id) on delete cascade,
  batch_id text not null,
  tag text not null,
  breed text not null check (breed in ('Somali Boran', 'Orma Boran', 'Surqo', 'Galla Goat', 'Black Head Persian Sheep')),
  stay_days int not null check (stay_days in (90, 120)),
  entry_date date not null,
  entry_weight numeric not null check (entry_weight > 0),
  entry_value numeric not null check (entry_value > 0),
  takaful_status text not null default 'Active' check (takaful_status in ('Active', 'Inactive')),
  advance_paid boolean not null default false,
  advance_amount numeric not null default 0 check (advance_amount >= 0),
  status text not null default 'Active' check (status in ('Active', 'Sold', 'Died')),
  exit_date date,
  notes text,
  created_at timestamptz not null default now()
);
create unique index animals_tag_key on public.animals (upper(tag));
create index animals_member_idx on public.animals (member_id);

create table public.weight_logs (
  id text primary key,
  animal_id text not null references public.animals (id) on delete cascade,
  day int not null,
  weight_kg numeric not null check (weight_kg > 0),
  verified boolean not null default false,
  recorded_on date not null,
  unique (animal_id, day)
);

create table public.care_checks (
  id text primary key,
  animal_id text not null references public.animals (id) on delete cascade,
  kind text not null check (kind in ('vaccine', 'dip')),
  item text not null,
  done_on date not null,
  unique (animal_id, kind, item)
);

create table public.feed_logs (
  id text primary key,
  log_date date not null unique,
  done boolean not null,
  notes text
);

create table public.cost_items (
  id text primary key,
  name text not null,
  rate_per_day numeric not null check (rate_per_day >= 0),
  source text not null,
  allocation text not null check (allocation in ('shared', 'individual')),
  sort int not null default 0
);

create table public.expenses (
  id text primary key,
  expense_date date not null,
  category text not null,
  description text not null,
  amount numeric not null check (amount > 0),
  source text not null,
  allocation text not null check (allocation in ('shared', 'individual')),
  animal_id text references public.animals (id) on delete cascade,
  ref text,
  created_at timestamptz not null default now(),
  check (allocation = 'shared' or animal_id is not null)
);

create table public.sales (
  id text primary key,
  animal_id text not null unique references public.animals (id) on delete cascade,
  sale_date date not null,
  sale_weight numeric,
  sell_price numeric not null check (sell_price > 0),
  mpesa_ref text,
  feedlot_expense numeric not null,
  breakdown jsonb not null default '[]',
  created_at timestamptz not null default now()
);

create table public.message_logs (
  id text primary key,
  member_id text references public.members (id) on delete set null,
  animal_id text references public.animals (id) on delete set null,
  channel text not null,
  template text not null,
  recipient_phone text not null,
  body text not null,
  status text not null,
  error text,
  created_at timestamptz not null default now()
);

-- Failed member logins, used to block PIN guessing (5 tries per 15 minutes per phone).
create table public.member_login_attempts (
  id bigint generated always as identity primary key,
  phone_key text not null,
  attempted_at timestamptz not null default now()
);
create index member_login_attempts_idx on public.member_login_attempts (phone_key, attempted_at);

-- ---------- audit trail ----------
create table public.audit_logs (
  id bigint generated always as identity primary key,
  table_name text not null,
  row_id text,
  action text not null,
  actor uuid default auth.uid(),
  at timestamptz not null default now(),
  old_row jsonb,
  new_row jsonb
);

create or replace function public.audit_row() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.audit_logs (table_name, row_id, action, old_row, new_row)
  values (tg_table_name, coalesce(to_jsonb(new) ->> 'id', to_jsonb(old) ->> 'id'), tg_op,
          case when tg_op <> 'INSERT' then to_jsonb(old) end,
          case when tg_op <> 'DELETE' then to_jsonb(new) end);
  return coalesce(new, old);
end $$;

do $$
declare t text;
begin
  foreach t in array array['settings','members','animals','weight_logs','care_checks','feed_logs','cost_items','expenses','sales'] loop
    execute format('create trigger %I after insert or update or delete on public.%I for each row execute function public.audit_row()', t || '_audit', t);
  end loop;
end $$;

-- ---------- security: ASALvest admins only ----------
do $$
declare t text;
begin
  foreach t in array array['settings','members','animals','weight_logs','care_checks','feed_logs','cost_items','expenses','sales','message_logs'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy %I on public.%I for all to authenticated using (public.is_admin()) with check (public.is_admin())', t || '_admin_all', t);
  end loop;
end $$;

alter table public.profiles enable row level security;
create policy profiles_self_read on public.profiles for select to authenticated using (id = auth.uid() or public.is_admin());

alter table public.audit_logs enable row level security;
create policy audit_admin_read on public.audit_logs for select to authenticated using (public.is_admin());

alter table public.member_login_attempts enable row level security; -- app server (service key) only

-- ---------- starting values ----------
insert into public.settings (id, vaccine_schedule) values (1, '[
  {"key":"fmd-lsd","label":"FMD + Lumpy Skin vaccine","day":0},
  {"key":"deworm-1","label":"Deworming at entry","day":0},
  {"key":"bq-anthrax","label":"Blackquarter / Anthrax vaccine","day":21},
  {"key":"deworm-2","label":"Deworming booster","day":45}
]');

insert into public.cost_items (id, name, rate_per_day, source, allocation, sort) values
  ('cost-1', 'Purchased Protein Supplement', 72, 'Outside Cash', 'individual', 1),
  ('cost-2', 'Purchased Beef Minerals & Salt', 28, 'Outside Cash', 'individual', 2),
  ('cost-3', 'Farm-Grown Fodder (Energy & Fiber)', 75, 'Internal / On-Farm', 'individual', 3),
  ('cost-4', 'Farm Labor, Water & Pen Maintenance', 35, 'Internal / Cash', 'individual', 4),
  ('cost-5', 'Vaccines, Deworming & Tick Control', 15, 'Outside Cash', 'individual', 5),
  ('cost-6', 'Transportation (In & Out)', 25, 'Outside Cash', 'individual', 6),
  ('cost-7', 'Livestock Insurance (120 Days)', 14, 'Outside Cash', 'individual', 7),
  ('cost-8', 'County Cess & Movement Permits', 4, 'Outside Cash', 'individual', 8),
  ('cost-9', 'Miscellaneous & Contingency', 12, 'Outside Cash', 'individual', 9),
  ('cost-10', 'Buffer / Variance Margin', 20, 'Reserve', 'individual', 10);
