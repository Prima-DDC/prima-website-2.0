-- The bridge between this register and the PDDC IIMS.
--
-- WHY THIS EXISTS
-- Both apps live in one Postgres. This website owns `public` entirely; the
-- IIMS owns ten schemas of its own (iam, crm, casework, intel, evidence,
-- docs, reporting, audit, notify, config). Investigations are run in the
-- IIMS, while this register is what the CEO dashboard and the admin screens
-- report on, so the two have to show the same cases.
--
-- WHY A MIRROR AND NOT A VIEW
-- A view over casework.cases would have to be readable by the anon and
-- authenticated keys, which means granting those roles access to IIMS data and
-- running it as its owner, bypassing the IIMS's row-level security. That would
-- void the classification model the IIMS is built on. Instead the IIMS pushes
-- a projection of each case into this table through one narrow, audited
-- function, and the register stays the only thing the website reads.
--
-- WHAT CROSSES
-- The register fields only: reference, title, client, type, status, priority,
-- assignee and dates. A case classified above CONFIDENTIAL crosses without its
-- title or client name, marked `iims_detail_withheld`, so the register can still
-- count it and say it exists without putting a restricted subject where the
-- website's keys can reach it.
--
-- Columns are added here, by the owner of `public`. The IIMS migration that
-- writes them checks they exist first and says so plainly if they do not.

alter table public.cases
  -- Which system the row belongs to. 'website' rows are created and edited
  -- here; 'iims' rows are a mirror and are read-only on this side.
  add column if not exists source text not null default 'website',
  add column if not exists iims_case_id uuid,
  add column if not exists iims_case_ref text,
  -- The lifecycle stage name as the IIMS shows it ("Evidence Collection"),
  -- kept alongside the mapped status so the register can show both the
  -- four-state summary this app understands and the real stage.
  add column if not exists iims_stage text,
  add column if not exists iims_classification text,
  add column if not exists iims_detail_withheld boolean not null default false,
  add column if not exists synced_at timestamptz;

alter table public.cases drop constraint if exists cases_source_check;
alter table public.cases add constraint cases_source_check
  check (source in ('website', 'iims'));

-- A mirrored row names its IIMS case, and a website row does not.
alter table public.cases drop constraint if exists cases_source_identifies_origin;
alter table public.cases add constraint cases_source_identifies_origin
  check (
    (source = 'iims' and iims_case_id is not null and iims_case_ref is not null)
    or (source = 'website' and iims_case_id is null)
  );

-- One register row per IIMS case. Partial, because website rows are all null
-- here and a plain unique index would allow only one of them.
create unique index if not exists cases_iims_case_id_idx
  on public.cases (iims_case_id) where iims_case_id is not null;

create index if not exists cases_source_idx on public.cases (source);

-- ---------------------------------------------------------------------------
-- A mirrored case is read-only on this side.
--
-- Without this, an admin editing a case in the register would change a row the
-- IIMS owns, and the next push from the IIMS would silently overwrite the
-- edit: the kind of divergence that is only noticed when two screens disagree
-- in a meeting. Refusing the write says where the case is edited instead.
--
-- The bridge identifies itself with a transaction-local setting rather than by
-- role, because it runs as the table's owner either way; `iims.bridge` is set
-- inside casework.publish_case_to_website and is local to its transaction.
-- ---------------------------------------------------------------------------
create or replace function public.cases_mirror_is_read_only()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if coalesce(current_setting('iims.bridge', true), '') = '1' then
    return case tg_op when 'DELETE' then old else new end;
  end if;

  if tg_op = 'DELETE' then
    raise exception
      'Case % is run in the PDDC IIMS and cannot be deleted from the website register.',
      old.case_number
      using errcode = 'insufficient_privilege';
  end if;

  raise exception
    'Case % is run in the PDDC IIMS. Edit it there; this register mirrors it.',
    old.case_number
    using errcode = 'insufficient_privilege';
end;
$$;

drop trigger if exists cases_mirror_read_only on public.cases;
create trigger cases_mirror_read_only
  before update or delete on public.cases
  for each row
  when (old.source = 'iims')
  execute function public.cases_mirror_is_read_only();

comment on column public.cases.source is
  'website: created and edited in this register. iims: a read-only mirror of a '
  'PDDC IIMS investigation, pushed by casework.publish_case_to_website.';
comment on column public.cases.iims_detail_withheld is
  'The IIMS case is classified above CONFIDENTIAL, so its title and client did '
  'not cross. The row exists so the case can still be counted and linked to.';
