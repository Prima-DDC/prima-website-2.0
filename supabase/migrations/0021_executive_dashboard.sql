-- Executive dashboard: the cash position register and the capability that
-- opens the KPI screens.
--
-- Bank balances are not derivable from anything the workspace already stores,
-- so Finance records them here: one row per account per date. The dashboard
-- reads the latest balance per account and charts the history.

create table if not exists public.cash_accounts (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  bank text not null,
  currency text not null,
  country text not null default 'Ghana',
  sort int not null default 0,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.cash_balances (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references public.cash_accounts (id) on delete cascade,
  balance numeric(14, 2) not null,
  as_of date not null,
  note text,
  recorded_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  -- One reading per account per day: recording the same day again corrects it.
  unique (account_id, as_of)
);

create index if not exists cash_balances_account_idx
  on public.cash_balances (account_id, as_of desc);

alter table public.cash_accounts enable row level security;
alter table public.cash_balances enable row level security;

drop policy if exists "admin manage cash accounts" on public.cash_accounts;
create policy "admin manage cash accounts" on public.cash_accounts
  for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "admin manage cash balances" on public.cash_balances;
create policy "admin manage cash balances" on public.cash_balances
  for all using (public.is_admin()) with check (public.is_admin());

-- Capability for the executive dashboard and its KPI analytics.
alter table public.role_capabilities drop constraint if exists role_capabilities_capability_check;
alter table public.role_capabilities add constraint role_capabilities_capability_check
  check (capability in (
    'manage_content', 'manage_media', 'manage_inbox',
    'manage_documents', 'manage_support', 'manage_users', 'manage_roles',
    'manage_accounting', 'manage_cases', 'view_kpi'
  ));

insert into public.role_capabilities (role, capability) values ('ceo', 'view_kpi')
on conflict (role, capability) do nothing;
