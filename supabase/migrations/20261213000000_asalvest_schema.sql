-- =====================================================================
-- ASALvest feedlot platform: database schema
-- Paste this whole file into Supabase > SQL Editor > New query > Run.
-- It is safe to run on a brand-new Supabase project.
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------

create table public.cooperatives (
  id            uuid primary key default gen_random_uuid(),
  name          text not null unique,
  county        text not null default 'Garissa',
  contact_phone text,
  created_at    timestamptz not null default now()
);

-- One row per login. role decides which portal the person sees.
create table public.profiles (
  id             uuid primary key references auth.users(id) on delete cascade,
  full_name      text,
  email          text,
  role           text not null default 'cooperative_user'
                 check (role in ('cooperative_user', 'asalvest_admin')),
  cooperative_id uuid references public.cooperatives(id) on delete set null,
  created_at     timestamptz not null default now(),
  constraint coop_user_needs_coop
    check (role = 'asalvest_admin' or cooperative_id is not null)
);

-- Replaces the yellow cells on the 'Assumptions' sheet, one row per cycle.
create table public.cycles (
  id                          uuid primary key default gen_random_uuid(),
  name                        text not null unique,
  start_date                  date,
  length_days                 int not null default 90 check (length_days > 0),
  planned_head_count          int not null default 50,
  target_adg                  numeric(6,3) not null default 1.5,
  entry_price_per_kg          numeric(10,2) not null default 200,
  sale_price_per_kg           numeric(10,2) not null default 278,
  pricing_basis               text not null default 'live' check (pricing_basis in ('live', 'carcass')),
  dressing_pct                numeric(5,4) not null default 0.55 check (dressing_pct > 0 and dressing_pct <= 1),
  shrinkage_pct               numeric(5,4) not null default 0.03 check (shrinkage_pct >= 0 and shrinkage_pct < 1),
  member_share_pct            numeric(5,4) not null default 0.70 check (member_share_pct between 0 and 1),
  asalvest_share_pct          numeric(5,4) not null default 0.30 check (asalvest_share_pct between 0 and 1),
  mortality_provision_pct     numeric(5,4) not null default 0.02 check (mortality_provision_pct between 0 and 1),
  cost_allocation_method      text not null default 'per_head' check (cost_allocation_method in ('per_head', 'animal_days')),
  -- Planning figures from the 'Unit Economics' sheet
  modelled_entry_weight       numeric(8,2) not null default 300,
  budget_feed_vet_per_head    numeric(12,2) not null default 24750,
  budget_fixed_fees_per_head  numeric(12,2) not null default 12800,
  status                      text not null default 'Running' check (status in ('Planning', 'Running', 'Closed')),
  is_current                  boolean not null default false,
  created_at                  timestamptz not null default now(),
  constraint shares_add_to_100 check (round(member_share_pct + asalvest_share_pct, 4) = 1)
);
-- Only one cycle can be the "current" one that new intakes go into.
create unique index cycles_one_current on public.cycles (is_current) where is_current;

create table public.members (
  id             uuid primary key default gen_random_uuid(),
  cooperative_id uuid not null references public.cooperatives(id),
  full_name      text not null,
  phone          text not null,
  national_id    text,
  gender         text not null check (gender in ('Male', 'Female')),
  is_youth       boolean not null default false,
  created_at     timestamptz not null default now()
);
create unique index members_coop_national_id on public.members (cooperative_id, national_id) where national_id is not null;

create table public.animals (
  id                 uuid primary key default gen_random_uuid(),
  tag_id             text not null unique,
  member_id          uuid not null references public.members(id),
  cooperative_id     uuid not null references public.cooperatives(id),
  cycle_id           uuid not null references public.cycles(id),
  breed              text not null default 'Somali Boran',
  sex_class          text not null default 'Bull' check (sex_class in ('Bull', 'Steer', 'Heifer', 'Cull Cow')),
  entry_date         date not null,
  entry_weight       numeric(8,2) not null check (entry_weight > 0),
  entry_price_per_kg numeric(10,2) not null check (entry_price_per_kg >= 0),
  entry_value        numeric(12,2) generated always as (round(entry_weight * entry_price_per_kg, 2)) stored,
  paid_at_entry      boolean not null default false,
  advance_amount     numeric(12,2) not null default 0 check (advance_amount >= 0),
  photo_path         text,
  notes              text,
  status             text not null default 'Active' check (status in ('Active', 'Sold', 'Died')),
  exit_date          date,
  -- Takaful (Islamic insurance) policy for this animal
  takaful_policy_no  text,
  insured_value      numeric(12,2),
  coverage_status    text check (coverage_status in ('Active', 'Claim Filed', 'Settled')),
  created_by         uuid references auth.users(id),
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);
create index on public.animals (cycle_id);
create index on public.animals (cooperative_id);
create index on public.animals (member_id);

-- Biweekly weighings: Day 14, 28, 42, 56, 70, 84.
create table public.weight_logs (
  id          uuid primary key default gen_random_uuid(),
  animal_id   uuid not null references public.animals(id) on delete cascade,
  day_number  int not null check (day_number in (14, 28, 42, 56, 70, 84)),
  weight_kg   numeric(8,2) not null check (weight_kg > 0),
  weighed_on  date,
  recorded_by uuid references auth.users(id),
  created_at  timestamptz not null default now(),
  unique (animal_id, day_number)
);

-- Vet events, vaccines, deworming, treatments, illness, and Takaful incidents/claims.
create table public.health_insurance_logs (
  id            uuid primary key default gen_random_uuid(),
  animal_id     uuid not null references public.animals(id) on delete cascade,
  log_type      text not null check (log_type in
                  ('Vaccination', 'Deworming', 'Treatment', 'Illness', 'Vet Check', 'Incident', 'Mortality', 'Takaful Claim')),
  event_date    date not null,
  description   text,
  vet_name      text,
  cost          numeric(12,2) not null default 0,
  incident_cause text,
  claim_payout  numeric(12,2) not null default 0,
  recorded_by   uuid references auth.users(id),
  created_at    timestamptz not null default now()
);
create index on public.health_insurance_logs (animal_id);

create table public.cycle_costs (
  id          uuid primary key default gen_random_uuid(),
  cycle_id    uuid not null references public.cycles(id),
  cost_date   date not null,
  category    text not null check (category in (
                'Feed & Fodder', 'Veterinary & Medicine', 'Water & Utilities', 'Labor',
                'Takaful Insurance', 'Logistics & Transport', 'County Fees & Cess',
                'Agent Commission', 'Other')),
  description text not null,
  amount      numeric(12,2) not null check (amount >= 0),
  paid_by_ref text,
  notes       text,
  created_by  uuid references auth.users(id),
  created_at  timestamptz not null default now()
);
create index on public.cycle_costs (cycle_id);

-- Sale and settlement for one animal. The money split is calculated by the app;
-- the *_snapshot columns freeze the figures at the moment the payout is marked paid.
create table public.payouts (
  id                         uuid primary key default gen_random_uuid(),
  animal_id                  uuid not null unique references public.animals(id) on delete cascade,
  sale_date                  date,
  final_sale_weight          numeric(8,2),
  sale_price                 numeric(12,2),
  mpesa_ref                  text,
  is_paid                    boolean not null default false,
  paid_on                    date,
  allocated_costs_snapshot   numeric(12,2),
  gross_profit_snapshot      numeric(12,2),
  member_share_snapshot      numeric(12,2),
  asalvest_share_snapshot    numeric(12,2),
  total_payout_snapshot      numeric(12,2),
  updated_by                 uuid references auth.users(id),
  created_at                 timestamptz not null default now(),
  updated_at                 timestamptz not null default now()
);

create table public.message_logs (
  id                  uuid primary key default gen_random_uuid(),
  cycle_id            uuid references public.cycles(id),
  member_id           uuid references public.members(id),
  animal_id           uuid references public.animals(id) on delete set null,
  channel             text not null check (channel in ('sms', 'whatsapp')),
  template            text not null,
  recipient_phone     text not null,
  body                text not null,
  status              text not null check (status in ('Sent', 'Failed', 'Simulated')),
  provider            text,
  provider_message_id text,
  error               text,
  sent_by             uuid references auth.users(id),
  created_at          timestamptz not null default now()
);

create table public.audit_logs (
  id              bigint generated always as identity primary key,
  table_name      text not null,
  record_id       uuid,
  animal_id       uuid,
  action          text not null,
  changed_by      uuid,
  changed_by_name text,
  changes         jsonb,
  created_at      timestamptz not null default now()
);
create index on public.audit_logs (animal_id);

-- ---------------------------------------------------------------------
-- Helper functions used by the security rules
-- ---------------------------------------------------------------------

create or replace function public.app_role() returns text
language sql stable security definer set search_path = public as $$
  select role from public.profiles where id = auth.uid()
$$;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select role = 'asalvest_admin' from public.profiles where id = auth.uid()), false)
$$;

create or replace function public.my_coop_id() returns uuid
language sql stable security definer set search_path = public as $$
  select cooperative_id from public.profiles where id = auth.uid()
$$;

create or replace function public.animal_in_my_coop(p_animal uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.animals a where a.id = p_animal and a.cooperative_id = public.my_coop_id())
$$;

create or replace function public.nairobi_today() returns date
language sql stable as $$ select (now() at time zone 'Africa/Nairobi')::date $$;

-- ---------------------------------------------------------------------
-- Triggers: keep data consistent and write the audit trail
-- ---------------------------------------------------------------------

create or replace function public.touch_updated_at() returns trigger
language plpgsql as $$ begin new.updated_at := now(); return new; end $$;

create trigger animals_touch before update on public.animals
  for each row execute function public.touch_updated_at();
create trigger payouts_touch before update on public.payouts
  for each row execute function public.touch_updated_at();

-- An animal always belongs to its owner's cooperative.
create or replace function public.animals_match_member_coop() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  select cooperative_id into new.cooperative_id from public.members where id = new.member_id;
  if new.cooperative_id is null then
    raise exception 'Member not found';
  end if;
  return new;
end $$;
create trigger animals_coop before insert or update of member_id, cooperative_id on public.animals
  for each row execute function public.animals_match_member_coop();

create or replace function public.write_audit() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_animal uuid;
  v_changes jsonb;
  v_new jsonb := case when tg_op = 'DELETE' then null else to_jsonb(new) end;
  v_old jsonb := case when tg_op = 'INSERT' then null else to_jsonb(old) end;
  v_name text;
begin
  if tg_table_name = 'animals' then
    v_animal := coalesce(new.id, old.id);
  else
    v_animal := coalesce(v_new->>'animal_id', v_old->>'animal_id')::uuid;
  end if;

  if tg_op = 'UPDATE' then
    select jsonb_object_agg(key, jsonb_build_object('from', v_old->key, 'to', value))
      into v_changes
      from jsonb_each(v_new)
     where v_old->key is distinct from value
       and key not in ('updated_at', 'created_at');
    if v_changes is null then return new; end if;
  elsif tg_op = 'INSERT' then
    v_changes := v_new - 'created_at' - 'updated_at' - 'id';
  else
    v_changes := v_old - 'created_at' - 'updated_at';
  end if;

  select coalesce(full_name, email) into v_name from public.profiles where id = auth.uid();

  insert into public.audit_logs (table_name, record_id, animal_id, action, changed_by, changed_by_name, changes)
  values (tg_table_name, coalesce(v_new->>'id', v_old->>'id')::uuid, v_animal, tg_op, auth.uid(),
          coalesce(v_name, 'System'), v_changes);
  return coalesce(new, old);
end $$;

create trigger audit_animals after insert or update or delete on public.animals
  for each row execute function public.write_audit();
create trigger audit_weights after insert or update or delete on public.weight_logs
  for each row execute function public.write_audit();
create trigger audit_health after insert or update or delete on public.health_insurance_logs
  for each row execute function public.write_audit();
create trigger audit_payouts after insert or update or delete on public.payouts
  for each row execute function public.write_audit();

-- ---------------------------------------------------------------------
-- Row-Level Security: cooperatives only ever see their own members and
-- animals. Costs, messages, audit and cycle settings are admin-only.
-- ---------------------------------------------------------------------

alter table public.cooperatives          enable row level security;
alter table public.profiles              enable row level security;
alter table public.cycles                enable row level security;
alter table public.members               enable row level security;
alter table public.animals               enable row level security;
alter table public.weight_logs           enable row level security;
alter table public.health_insurance_logs enable row level security;
alter table public.cycle_costs           enable row level security;
alter table public.payouts               enable row level security;
alter table public.message_logs          enable row level security;
alter table public.audit_logs            enable row level security;

create policy coops_read on public.cooperatives for select to authenticated
  using (public.is_admin() or id = public.my_coop_id());
create policy coops_admin on public.cooperatives for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy profiles_read on public.profiles for select to authenticated
  using (id = auth.uid() or public.is_admin());
create policy profiles_admin on public.profiles for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy cycles_admin on public.cycles for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy members_read on public.members for select to authenticated
  using (public.is_admin() or cooperative_id = public.my_coop_id());
create policy members_insert on public.members for insert to authenticated
  with check (public.is_admin() or cooperative_id = public.my_coop_id());
create policy members_update on public.members for update to authenticated
  using (public.is_admin() or cooperative_id = public.my_coop_id())
  with check (public.is_admin() or cooperative_id = public.my_coop_id());
create policy members_delete on public.members for delete to authenticated
  using (public.is_admin());

create policy animals_read on public.animals for select to authenticated
  using (public.is_admin() or cooperative_id = public.my_coop_id());
create policy animals_insert on public.animals for insert to authenticated
  with check (public.is_admin() or (cooperative_id = public.my_coop_id() and status = 'Active'));
create policy animals_admin_update on public.animals for update to authenticated
  using (public.is_admin()) with check (public.is_admin());
create policy animals_admin_delete on public.animals for delete to authenticated
  using (public.is_admin());

create policy weights_read on public.weight_logs for select to authenticated
  using (public.is_admin() or public.animal_in_my_coop(animal_id));
create policy weights_admin on public.weight_logs for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy health_read on public.health_insurance_logs for select to authenticated
  using (public.is_admin() or public.animal_in_my_coop(animal_id));
create policy health_admin on public.health_insurance_logs for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy payouts_read on public.payouts for select to authenticated
  using (public.is_admin() or public.animal_in_my_coop(animal_id));
create policy payouts_admin on public.payouts for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy costs_admin on public.cycle_costs for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
create policy messages_admin on public.message_logs for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
create policy audit_admin_read on public.audit_logs for select to authenticated
  using (public.is_admin());

-- Cooperatives need cycle names and the default buy price for intake (not sale prices or budgets).
create or replace function public.cycle_names()
returns table (id uuid, name text, start_date date, length_days int, status text, is_current boolean, entry_price_per_kg numeric)
language sql stable security definer set search_path = public as $$
  select id, name, start_date, length_days, status, is_current, entry_price_per_kg
    from public.cycles
   where auth.uid() is not null
   order by start_date nulls last, name
$$;

-- ---------------------------------------------------------------------
-- Member statement: everything needed for one animal's statement.
-- Cooperatives can call it for their own animals only. It exposes only
-- this animal's share of costs (by category), never the full cost ledger.
-- ---------------------------------------------------------------------
create or replace function public.member_statement(p_tag text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  a public.animals;
  v_total numeric;
  v_heads int;
  v_days numeric;
  v_days_this numeric;
  v_share numeric;
  v_cycle public.cycles;
begin
  select * into a from public.animals where tag_id = p_tag;
  if not found then return null; end if;
  if not (public.is_admin() or a.cooperative_id = public.my_coop_id()) then
    raise exception 'Not allowed';
  end if;

  select * into v_cycle from public.cycles where id = a.cycle_id;

  -- Allocation basis: costs are shared across Active + Sold animals in the cycle.
  select count(*), coalesce(sum(greatest(0, coalesce(x.exit_date, public.nairobi_today()) - x.entry_date)), 0)
    into v_heads, v_days
    from public.animals x
   where x.cycle_id = a.cycle_id and x.status in ('Active', 'Sold');
  select coalesce(sum(amount), 0) into v_total from public.cycle_costs where cycle_id = a.cycle_id;
  v_days_this := greatest(0, coalesce(a.exit_date, public.nairobi_today()) - a.entry_date);

  if a.status = 'Died' then
    v_share := 0;
  elsif v_cycle.cost_allocation_method = 'animal_days' then
    v_share := case when v_days > 0 then v_days_this / v_days else 0 end;
  else
    v_share := case when v_heads > 0 then 1.0 / v_heads else 0 end;
  end if;

  return jsonb_build_object(
    'animal', to_jsonb(a),
    'member', (select to_jsonb(m) from public.members m where m.id = a.member_id),
    'cooperative', (select to_jsonb(c) from public.cooperatives c where c.id = a.cooperative_id),
    'cycle', jsonb_build_object(
        'id', v_cycle.id, 'name', v_cycle.name, 'start_date', v_cycle.start_date,
        'length_days', v_cycle.length_days, 'target_adg', v_cycle.target_adg,
        'sale_price_per_kg', v_cycle.sale_price_per_kg, 'pricing_basis', v_cycle.pricing_basis,
        'dressing_pct', v_cycle.dressing_pct, 'shrinkage_pct', v_cycle.shrinkage_pct,
        'member_share_pct', v_cycle.member_share_pct, 'asalvest_share_pct', v_cycle.asalvest_share_pct,
        'cost_allocation_method', v_cycle.cost_allocation_method),
    'weights', coalesce((select jsonb_agg(to_jsonb(w) order by w.day_number) from public.weight_logs w where w.animal_id = a.id), '[]'::jsonb),
    'health', coalesce((select jsonb_agg(to_jsonb(h) order by h.event_date) from public.health_insurance_logs h where h.animal_id = a.id), '[]'::jsonb),
    'payout', (select to_jsonb(p) from public.payouts p where p.animal_id = a.id),
    'allocation', jsonb_build_object(
        'method', v_cycle.cost_allocation_method,
        'share_of_cycle_costs', v_share,
        'allocated_total', round(v_total * v_share, 2),
        'by_category', coalesce((
          select jsonb_agg(jsonb_build_object('category', category, 'amount', round(sum_amt * v_share, 2)) order by sum_amt desc)
            from (select category, sum(amount) sum_amt from public.cycle_costs where cycle_id = a.cycle_id group by category) t
        ), '[]'::jsonb))
  );
end $$;

grant execute on function public.member_statement(text) to authenticated;
grant execute on function public.cycle_names() to authenticated;

-- ---------------------------------------------------------------------
-- Photo storage (private bucket; the app shows photos via short-lived links)
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('animal-photos', 'animal-photos', false)
on conflict (id) do nothing;

create policy photos_read on storage.objects for select to authenticated
  using (bucket_id = 'animal-photos');
create policy photos_upload on storage.objects for insert to authenticated
  with check (bucket_id = 'animal-photos');
