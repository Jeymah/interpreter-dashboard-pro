-- INTERPRETER DASHBOARD PRO — migration additive : module BINÔMES
-- À exécuter UNE SEULE FOIS dans Supabase > SQL Editor > New query.
-- Cette migration ajoute les tables du module sans modifier/supprimer les données existantes.

create table if not exists public.interpreter_partners (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  name text not null,
  phone text,
  email text,
  languages text,
  specialties text,
  notes text,
  created_at timestamptz not null default now()
);

create table if not exists public.mission_partners (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  partner_id uuid not null references public.interpreter_partners(id) on delete restrict,
  mission_id uuid not null references public.missions(id) on delete cascade,
  start_date date not null,
  end_date date not null,
  calendar_days integer not null check (calendar_days >= 0),
  manual_days boolean not null default false,
  daily_rate numeric(14,2) not null default 0 check (daily_rate >= 0),
  fee_total numeric(14,2) not null default 0 check (fee_total >= 0),
  commission_mode text not null default 'none' check (commission_mode in ('none','percent','fixed')),
  commission_value numeric(14,2) not null default 0 check (commission_value >= 0),
  commission_amount numeric(14,2) not null default 0 check (commission_amount >= 0),
  retrocession_mode text not null default 'none' check (retrocession_mode in ('none','percent','fixed')),
  retrocession_value numeric(14,2) not null default 0 check (retrocession_value >= 0),
  retrocession_amount numeric(14,2) not null default 0 check (retrocession_amount >= 0),
  notes text,
  created_at timestamptz not null default now(),
  check (end_date >= start_date)
);

create table if not exists public.partner_payments (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  mission_partner_id uuid not null references public.mission_partners(id) on delete cascade,
  partner_id uuid not null references public.interpreter_partners(id) on delete restrict,
  mission_id uuid not null references public.missions(id) on delete cascade,
  payment_date date not null default current_date,
  amount numeric(14,2) not null check (amount > 0),
  method text,
  reference text,
  notes text,
  created_at timestamptz not null default now()
);

create index if not exists interpreter_partners_workspace_idx
  on public.interpreter_partners(workspace_id, name);
create index if not exists mission_partners_workspace_idx
  on public.mission_partners(workspace_id, mission_id);
create index if not exists mission_partners_partner_idx
  on public.mission_partners(partner_id);
create index if not exists partner_payments_workspace_date_idx
  on public.partner_payments(workspace_id, payment_date desc);
create index if not exists partner_payments_assignment_idx
  on public.partner_payments(mission_partner_id);

alter table public.interpreter_partners enable row level security;
alter table public.mission_partners enable row level security;
alter table public.partner_payments enable row level security;

drop policy if exists "workspace members manage interpreter_partners" on public.interpreter_partners;
create policy "workspace members manage interpreter_partners"
on public.interpreter_partners for all to authenticated
using (exists (
  select 1 from public.workspace_members m
  where m.workspace_id = interpreter_partners.workspace_id and m.user_id = auth.uid()
))
with check (exists (
  select 1 from public.workspace_members m
  where m.workspace_id = interpreter_partners.workspace_id and m.user_id = auth.uid()
));

drop policy if exists "workspace members manage mission_partners" on public.mission_partners;
create policy "workspace members manage mission_partners"
on public.mission_partners for all to authenticated
using (exists (
  select 1 from public.workspace_members m
  where m.workspace_id = mission_partners.workspace_id and m.user_id = auth.uid()
))
with check (exists (
  select 1 from public.workspace_members m
  where m.workspace_id = mission_partners.workspace_id and m.user_id = auth.uid()
));

drop policy if exists "workspace members manage partner_payments" on public.partner_payments;
create policy "workspace members manage partner_payments"
on public.partner_payments for all to authenticated
using (exists (
  select 1 from public.workspace_members m
  where m.workspace_id = partner_payments.workspace_id and m.user_id = auth.uid()
))
with check (exists (
  select 1 from public.workspace_members m
  where m.workspace_id = partner_payments.workspace_id and m.user_id = auth.uid()
));

grant select, insert, update, delete
on public.interpreter_partners, public.mission_partners, public.partner_payments
to authenticated;

-- Pour la synchronisation en temps réel, ajouter ces trois tables à la publication
-- supabase_realtime depuis Database > Publications si cette option est activée.
