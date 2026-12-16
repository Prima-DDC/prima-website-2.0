-- Investigations register. The CEO dashboard reports case status (assigned,
-- ongoing, completed, overdue) and there was no case entity to report on, so
-- this adds one. "Overdue" is never stored: it is derived from due_on against
-- the current date, so a case cannot sit in a stale overdue state.

create table if not exists public.cases (
  id uuid primary key default gen_random_uuid(),
  case_number text not null unique,
  title text not null,
  client_name text not null,
  case_type text not null,
  status text not null default 'assigned'
    check (status in ('assigned', 'ongoing', 'on_hold', 'completed')),
  priority text not null default 'normal'
    check (priority in ('low', 'normal', 'high')),
  assigned_to uuid references public.profiles (id) on delete set null,
  opened_on date not null default current_date,
  due_on date,
  completed_on date,
  summary text,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists cases_status_idx on public.cases (status);
create index if not exists cases_assigned_to_idx on public.cases (assigned_to);
create index if not exists cases_due_on_idx on public.cases (due_on);
create index if not exists cases_opened_on_idx on public.cases (opened_on);

-- Case numbers share the existing ops counter table (PRIMA-CS-YYYY-NNNN).
create or replace function public.next_case_number()
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_year int := extract(year from now())::int;
  v_seq int;
begin
  insert into public.ops_counters (doc_type, year, seq)
  values ('case', v_year, 1)
  on conflict (doc_type, year)
  do update set seq = public.ops_counters.seq + 1
  returning seq into v_seq;

  return 'PRIMA-CS-' || v_year || '-' || lpad(v_seq::text, 4, '0');
end;
$$;

create or replace function public.set_case_number()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.case_number is null or new.case_number = '' then
    new.case_number := public.next_case_number();
  end if;
  return new;
end;
$$;

drop trigger if exists cases_case_number on public.cases;
create trigger cases_case_number
  before insert on public.cases
  for each row execute function public.set_case_number();

-- Reads and writes go through the server with a capability check, so the table
-- itself is closed to the anon and authenticated keys apart from admins.
alter table public.cases enable row level security;

drop policy if exists "admin manage cases" on public.cases;
create policy "admin manage cases" on public.cases
  for all using (public.is_admin()) with check (public.is_admin());

-- New capability for the register. The CHECK has to be rebuilt with the full
-- list every time a capability is added.
alter table public.role_capabilities drop constraint if exists role_capabilities_capability_check;
alter table public.role_capabilities add constraint role_capabilities_capability_check
  check (capability in (
    'manage_content', 'manage_media', 'manage_inbox',
    'manage_documents', 'manage_support', 'manage_users', 'manage_roles',
    'manage_accounting', 'manage_cases'
  ));

-- Operations runs investigations; Manager and CEO oversee them. Admin holds
-- every capability implicitly and is not listed here.
insert into public.role_capabilities (role, capability) values
  ('operations', 'manage_cases'),
  ('manager', 'manage_cases'),
  ('ceo', 'manage_cases')
on conflict (role, capability) do nothing;
