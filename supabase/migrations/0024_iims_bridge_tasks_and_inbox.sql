-- The second span of the bridge: investigation tasks, the enquiry inbox and
-- the notification bell.
--
-- WHY THIS EXISTS
-- 0023 put IIMS cases in this register. A case on its own does not tell an
-- officer what is being done about it, so the work items come across too, and
-- the two things the website already collects that the IIMS needs upstream
-- (contact submissions) get somewhere to record that the IIMS has taken them.
--
-- THE SAME SHAPE AS 0023
-- The IIMS pushes a projection through narrow SECURITY DEFINER functions it
-- owns. Nothing here reads IIMS data. The columns and the table are created
-- here, by the owner of `public`; the IIMS migration that writes them checks
-- they exist and says so plainly if they do not.

-- ---------------------------------------------------------------------------
-- 1. Tasks on a mirrored case.
-- ---------------------------------------------------------------------------
-- A pure mirror, so it has SELECT policies and no others: `authenticated` has
-- no way to write a row, and the IIMS's publish function runs as the owner of
-- the schema and is not subject to row-level security at all. That is simpler
-- than the trigger guard 0023 needed, which only existed because
-- public.cases already carried an "admin manage cases" policy for ALL.
create table if not exists public.case_tasks (
  -- The IIMS task id, used directly as the primary key: there is exactly one
  -- row per IIMS task and no website-created tasks, so a separate identity
  -- would buy nothing and make the upsert harder to read.
  iims_task_id uuid primary key,
  task_ref text not null,
  case_id uuid not null references public.cases(id) on delete cascade,
  title text,
  assigned_to uuid references public.profiles(id) on delete set null,
  status text not null,
  priority text not null,
  due_date date,
  -- Set when the case the task belongs to is classified above CONFIDENTIAL.
  -- The title is then null and the register says "Restricted" in its place,
  -- exactly as it does for the case itself.
  detail_withheld boolean not null default false,
  synced_at timestamptz not null default now()
);

create index if not exists case_tasks_case_idx on public.case_tasks (case_id);
create index if not exists case_tasks_assigned_idx on public.case_tasks (assigned_to);

alter table public.case_tasks enable row level security;

drop policy if exists "case tasks read" on public.case_tasks;
create policy "case tasks read" on public.case_tasks
  for select using (
    public.has_capability('manage_cases')
    -- So somebody assigned work in the IIMS sees it here even if running
    -- cases is not their job.
    or assigned_to = auth.uid()
  );

comment on table public.case_tasks is
  'Read-only mirror of casework.tasks in the PDDC IIMS. Written only by '
  'casework.publish_task_to_website. Edit tasks in the IIMS.';

-- ---------------------------------------------------------------------------
-- 2. Contact submissions the IIMS has taken up as enquiries.
-- ---------------------------------------------------------------------------
-- The website keeps owning the submission. These two columns only record that
-- somebody in the IIMS has opened an enquiry from it, so the inbox can show
-- "already taken up" instead of offering it twice.
alter table public.contact_submissions
  add column if not exists iims_enquiry_id uuid,
  add column if not exists iims_enquiry_ref text;

create unique index if not exists contact_submissions_iims_enquiry_idx
  on public.contact_submissions (iims_enquiry_id)
  where iims_enquiry_id is not null;

-- ---------------------------------------------------------------------------
-- 3. Notifications raised in the IIMS.
-- ---------------------------------------------------------------------------
-- public.notifications is already strictly own-row: the only policies on it
-- are `user_id = auth.uid()` for select and update. An IIMS notification
-- mirrored here is therefore readable by exactly the person it was addressed
-- to in the IIMS, and by nobody else, which is what makes this safe to do at
-- all. Only the subject line and a link cross; the body says where to read it.
alter table public.notifications
  add column if not exists iims_notification_id uuid;

create unique index if not exists notifications_iims_notification_idx
  on public.notifications (iims_notification_id)
  where iims_notification_id is not null;
