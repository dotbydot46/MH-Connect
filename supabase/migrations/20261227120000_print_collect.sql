-- MH Connect Print & Collect: orders, staff list and private document storage.
-- Browsers never read these tables directly. The Edge Functions use the service
-- role, so Row Level Security is enabled with no policies for anon/authenticated.

create table if not exists public.print_orders (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique,
  access_token_hash text not null,
  status text not null default 'uploading' check (
    status in ('uploading', 'awaiting_payment', 'paid', 'printing', 'ready', 'collected', 'cancelled', 'expired')
  ),
  customer_name text not null check (char_length(customer_name) between 2 and 80),
  customer_email text not null check (char_length(customer_email) between 5 and 120),
  customer_phone text not null check (char_length(customer_phone) between 10 and 30),
  collection_preference text not null default '' check (char_length(collection_preference) <= 80),
  notes text not null default '' check (char_length(notes) <= 500),
  colour text not null check (colour in ('bw', 'colour')),
  sides text not null check (sides in ('single', 'double')),
  copies integer not null check (copies between 1 and 20),
  files jsonb not null default '[]'::jsonb,
  page_count integer,
  printed_sides integer,
  amount_pence integer check (amount_pence is null or amount_pence > 0),
  price_lines jsonb,
  sumup_checkout_id text,
  sumup_checkout_url text,
  sumup_checkout_created_at timestamptz,
  sumup_checkout_ids text[] not null default '{}',
  sumup_transaction_code text,
  paid_at timestamptz,
  printing_at timestamptz,
  ready_at timestamptz,
  collected_at timestamptz,
  cancelled_at timestamptz,
  expired_at timestamptz,
  files_deleted_at timestamptz,
  notified_paid_at timestamptz,
  notified_ready_at timestamptz,
  staff_note text not null default '' check (char_length(staff_note) <= 500),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists print_orders_status_created_idx on public.print_orders (status, created_at desc);
create index if not exists print_orders_checkout_ids_idx on public.print_orders using gin (sumup_checkout_ids);

create or replace function public.print_orders_touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists print_orders_touch_updated_at on public.print_orders;
create trigger print_orders_touch_updated_at
before update on public.print_orders
for each row execute function public.print_orders_touch_updated_at();

create table if not exists public.print_staff (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

alter table public.print_orders enable row level security;
alter table public.print_staff enable row level security;
revoke all on public.print_orders from anon, authenticated;
revoke all on public.print_staff from anon, authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('print-uploads', 'print-uploads', false, 15728640, array['application/pdf', 'image/jpeg', 'image/png'])
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;
