-- Payments were all-or-nothing: a money document was either unpaid or paid.
-- An invoice settled in instalments had nowhere to live, so it sat as unpaid
-- and the collected figure understated what had actually come in.
--
-- A third state, 'partial', carries the amount received so far. The document
-- total still comes from its line items, so only the partial state needs an
-- amount stored against it: unpaid collects nothing and paid collects the lot.

alter table public.ops_documents
  add column if not exists amount_paid numeric(14, 2) not null default 0;

alter table public.ops_documents drop constraint if exists ops_documents_payment_status_check;
alter table public.ops_documents add constraint ops_documents_payment_status_check
  check (payment_status in ('unpaid', 'partial', 'paid'));

-- An unpaid document cannot carry a part payment, and nothing can be negative.
alter table public.ops_documents drop constraint if exists ops_documents_amount_paid_check;
alter table public.ops_documents add constraint ops_documents_amount_paid_check
  check (amount_paid >= 0 and (payment_status <> 'unpaid' or amount_paid = 0));

create index if not exists ops_documents_payment_status_idx
  on public.ops_documents (payment_status);
