-- =============================================================================
-- Skema Database & Row Level Security — Web Artefax
-- Jalankan file ini di Supabase SQL Editor.
-- =============================================================================

create extension if not exists "pgcrypto";

-- -----------------------------------------------------------------------------
-- 1. ENUM TYPES
-- -----------------------------------------------------------------------------
do $$ begin
  create type public.user_role as enum ('admin', 'karyawan');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.account_status as enum ('menunggu', 'aktif', 'nonaktif');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.item_condition as enum ('baik', 'rusak');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.event_status as enum ('terjadwal', 'berlangsung', 'selesai', 'dibatalkan');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.budget_status as enum ('draft', 'disetujui');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.transaction_type as enum ('masuk', 'keluar');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.invoice_status as enum ('draft', 'terkirim', 'dibayar_sebagian', 'lunas', 'terlambat');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.notification_status as enum ('antre', 'terkirim', 'gagal');
exception when duplicate_object then null; end $$;

-- -----------------------------------------------------------------------------
-- 2. PROFILES (Akun Admin & Karyawan)
-- -----------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null,
  whatsapp_number text not null,
  role public.user_role not null default 'karyawan',
  status public.account_status not null default 'menunggu',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Trigger pendaftaran mandiri: paksa role = 'karyawan' dan status = 'menunggu'
-- agar pendaftar tidak pernah bisa menetapkan role admin dari sisi client.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  raw_wa text;
  normalized_wa text;
begin
  raw_wa := coalesce(new.raw_user_meta_data ->> 'whatsapp_number', '');
  normalized_wa := regexp_replace(raw_wa, '[^0-9]', '', 'g');
  if left(normalized_wa, 1) = '0' then
    normalized_wa := '62' || substr(normalized_wa, 2);
  end if;

  insert into public.profiles (id, full_name, whatsapp_number, role, status)
  values (
    new.id,
    coalesce(nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''), split_part(new.email, '@', 1)),
    coalesce(nullif(normalized_wa, ''), '62'),
    'karyawan',
    'menunggu'
  );
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Helper RLS
create or replace function public.is_active_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and role = 'admin'
      and status = 'aktif'
  );
$$;

create or replace function public.is_active_user()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and status = 'aktif'
  );
$$;

create or replace function public.is_assigned_to_event(target_event_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.event_assignments
    where event_id = target_event_id
      and employee_id = auth.uid()
  );
$$;

-- -----------------------------------------------------------------------------
-- 3. CLIENTS & EVENTS
-- -----------------------------------------------------------------------------
create table if not exists public.clients (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  contact text,
  address text,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  client_id uuid references public.clients (id) on delete set null,
  title text not null,
  location_name text not null,
  shareloc_url text check (shareloc_url is null or shareloc_url ~* '^https://'),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  notes text,
  status public.event_status not null default 'terjadwal',
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.event_assignments (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events (id) on delete cascade,
  employee_id uuid not null references public.profiles (id) on delete restrict,
  duty text,
  created_at timestamptz not null default now(),
  unique (event_id, employee_id)
);

-- Validasi bentrok jadwal penugasan karyawan (F-06):
-- Karyawan boleh ditugaskan di beberapa event pada hari yang sama asalkan
-- jam mulai dan jam selesai tidak beririsan (starts_at < other_ends_at AND ends_at > other_starts_at).
create or replace function public.validate_event_assignment_schedule()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  target_start timestamptz;
  target_end timestamptz;
  target_status public.event_status;
  conflict_title text;
begin
  select starts_at, ends_at, status
    into target_start, target_end, target_status
    from public.events
    where id = new.event_id;

  if target_start is null then
    raise exception 'Event tidak ditemukan.';
  end if;

  if target_status = 'dibatalkan' then
    raise exception 'Event yang dibatalkan tidak dapat diberi penugasan.';
  end if;

  if target_status = 'selesai' or target_end <= now() then
    raise exception 'Waktu akhir event sudah selesai dan tidak dapat diberi penugasan baru.';
  end if;

  select e.title
    into conflict_title
    from public.event_assignments ea
    join public.events e on e.id = ea.event_id
    where ea.employee_id = new.employee_id
      and ea.event_id <> new.event_id
      and e.status not in ('dibatalkan', 'selesai')
      and e.ends_at > now()
      and target_start < e.ends_at
      and target_end > e.starts_at
    limit 1;

  if conflict_title is not null then
    raise exception 'Jadwal karyawan bentrok dengan event "%". Pastikan jam mulai dan selesai tidak beririsan.', conflict_title;
  end if;

  return new;
end;
$$;

drop trigger if exists check_event_assignment_schedule on public.event_assignments;
create trigger check_event_assignment_schedule
  before insert or update on public.event_assignments
  for each row execute function public.validate_event_assignment_schedule();

-- -----------------------------------------------------------------------------
-- 4. INVENTORI & PEMINJAMAN
-- -----------------------------------------------------------------------------
create table if not exists public.item_categories (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  created_at timestamptz not null default now()
);

insert into public.item_categories (name) values
  ('Audio'),
  ('Lighting'),
  ('Visual / LED'),
  ('Kabel & Kelistrikan'),
  ('Rigging & Panggung'),
  ('Perlengkapan Lainnya')
on conflict (name) do nothing;

create table if not exists public.items (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null,
  category text not null,
  total_qty integer not null check (total_qty >= 0),
  condition public.item_condition not null default 'baik',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.item_stock_logs (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null references public.items (id) on delete cascade,
  added_qty integer not null check (added_qty > 0),
  added_by uuid not null references public.profiles (id) on delete restrict,
  notes text,
  created_at timestamptz not null default now()
);

create table if not exists public.loans (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null references public.items (id) on delete restrict,
  employee_id uuid not null references public.profiles (id) on delete restrict,
  event_id uuid references public.events (id) on delete set null,
  qty integer not null check (qty > 0),
  ready_checked_at timestamptz,
  ready_checked_by uuid references public.profiles (id) on delete set null,
  borrowed_at timestamptz not null default now(),
  planned_return_at timestamptz,
  returned_at timestamptz,
  return_condition public.item_condition,
  return_notes text,
  returned_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

alter table public.loans add column if not exists ready_checked_at timestamptz;
alter table public.loans add column if not exists ready_checked_by uuid references public.profiles (id) on delete set null;

-- Barang tambahan di luar inventori gudang untuk sebuah event (nama barang, jumlah, keterangan tambahan)
create table if not exists public.event_external_items (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events (id) on delete cascade,
  name text not null,
  qty integer not null default 1 check (qty > 0),
  note text,
  ready_checked_at timestamptz,
  ready_checked_by uuid references public.profiles (id) on delete set null,
  returned_at timestamptz,
  return_condition public.item_condition,
  returned_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

alter table public.event_external_items add column if not exists ready_checked_at timestamptz;
alter table public.event_external_items add column if not exists ready_checked_by uuid references public.profiles (id) on delete set null;
alter table public.event_external_items add column if not exists returned_at timestamptz;
alter table public.event_external_items add column if not exists return_condition public.item_condition;
alter table public.event_external_items add column if not exists returned_by uuid references public.profiles (id) on delete set null;

alter table public.event_external_items enable row level security;

create or replace function public.is_event_pic(target_event_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.event_assignments
    where event_id = target_event_id
      and employee_id = auth.uid()
      and upper(coalesce(duty, '')) like '%PIC%'
  );
$$;

drop policy if exists "event_external_items_admin_all" on public.event_external_items;
create policy "event_external_items_admin_all"
  on public.event_external_items
  for all
  using (public.is_active_admin())
  with check (public.is_active_admin());

drop policy if exists "event_external_items_assigned_read" on public.event_external_items;
create policy "event_external_items_assigned_read"
  on public.event_external_items
  for select
  using (public.is_active_user() and public.is_assigned_to_event(event_id));

drop policy if exists "event_external_items_pic_update" on public.event_external_items;
create policy "event_external_items_pic_update"
  on public.event_external_items
  for update
  using (public.is_active_user() and public.is_event_pic(event_id))
  with check (public.is_active_user() and public.is_event_pic(event_id));

-- Validasi batas stok saat peminjaman disimpan bersamaan (F-10)
create or replace function public.validate_loan_stock()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  item_total integer;
  item_cond public.item_condition;
  currently_out integer;
begin
  select total_qty, condition
    into item_total, item_cond
    from public.items
    where id = new.item_id
    for update;

  if item_total is null then
    raise exception 'Barang tidak ditemukan.';
  end if;

  if item_cond = 'rusak' then
    raise exception 'Barang sedang berstatus rusak dan tidak dapat dipinjam.';
  end if;

  select coalesce(sum(qty), 0)
    into currently_out
    from public.loans
    where item_id = new.item_id
      and returned_at is null
      and id <> coalesce(new.id, '00000000-0000-0000-0000-000000000000'::uuid);

  if (currently_out + new.qty) > item_total then
    raise exception 'Jumlah dibawa (%) melebihi stok tersedia (%).', new.qty, greatest(item_total - currently_out, 0);
  end if;

  return new;
end;
$$;

drop trigger if exists check_loan_stock_before_insert on public.loans;
create trigger check_loan_stock_before_insert
  before insert on public.loans
  for each row execute function public.validate_loan_stock();

-- -----------------------------------------------------------------------------
-- 5. KEUANGAN (KHUSUS ADMIN - F-25)
-- -----------------------------------------------------------------------------
create table if not exists public.budgets (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events (id) on delete cascade,
  status public.budget_status not null default 'draft',
  total numeric(14, 2) not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.budget_lines (
  id uuid primary key default gen_random_uuid(),
  budget_id uuid not null references public.budgets (id) on delete cascade,
  category text not null,
  description text not null,
  qty numeric(12, 2) not null default 1,
  unit text not null default 'unit',
  unit_price numeric(14, 2) not null default 0,
  realization numeric(14, 2) not null default 0
);

create table if not exists public.event_transactions (
  id uuid primary key default gen_random_uuid(),
  event_id uuid references public.events (id) on delete set null,
  type public.transaction_type not null,
  category text not null,
  description text not null,
  amount numeric(14, 2) not null check (amount > 0),
  transaction_date date not null default current_date,
  recorded_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

alter table public.event_transactions alter column event_id drop not null;

create sequence if not exists public.invoice_number_seq start 1;

create table if not exists public.invoices (
  id uuid primary key default gen_random_uuid(),
  invoice_number text not null unique default (
    'INV-' || to_char(now(), 'YYYYMM') || '-' || lpad(nextval('public.invoice_number_seq')::text, 4, '0')
  ),
  client_id uuid references public.clients (id) on delete set null,
  event_id uuid references public.events (id) on delete set null,
  issued_date date not null default current_date,
  due_date date not null,
  tax_percent numeric(5, 2) not null default 0,
  total numeric(14, 2) not null default 0,
  status public.invoice_status not null default 'draft',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.invoice_lines (
  id uuid primary key default gen_random_uuid(),
  invoice_id uuid not null references public.invoices (id) on delete cascade,
  description text not null,
  qty numeric(12, 2) not null default 1,
  unit text not null default 'unit',
  unit_price numeric(14, 2) not null default 0
);

create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  invoice_id uuid not null references public.invoices (id) on delete cascade,
  payment_date date not null default current_date,
  amount numeric(14, 2) not null,
  method text not null,
  notes text,
  recorded_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- 6. NOTIFIKASI WHATSAPP
-- -----------------------------------------------------------------------------
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  assignment_id uuid references public.event_assignments (id) on delete set null,
  target_number text not null,
  message text not null,
  status public.notification_status not null default 'antre',
  error_message text,
  sent_at timestamptz,
  created_at timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- 7. ROW LEVEL SECURITY (RLS)
-- -----------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.clients enable row level security;
alter table public.events enable row level security;
alter table public.event_assignments enable row level security;
alter table public.item_categories enable row level security;
alter table public.items enable row level security;
alter table public.item_stock_logs enable row level security;
alter table public.loans enable row level security;
alter table public.budgets enable row level security;
alter table public.budget_lines enable row level security;
alter table public.event_transactions enable row level security;
alter table public.invoices enable row level security;
alter table public.invoice_lines enable row level security;
alter table public.payments enable row level security;
alter table public.notifications enable row level security;

-- PROFILES
drop policy if exists "profiles_select_own_or_admin" on public.profiles;
create policy "profiles_select_own_or_admin"
  on public.profiles for select
  using (auth.uid() = id or public.is_active_admin());

drop policy if exists "profiles_update_admin" on public.profiles;
create policy "profiles_update_admin"
  on public.profiles for update
  using (public.is_active_admin());

drop policy if exists "profiles_update_own_safe" on public.profiles;
create policy "profiles_update_own_safe"
  on public.profiles for update
  using (auth.uid() = id)
  with check (
    auth.uid() = id
    and role = (select p.role from public.profiles p where p.id = auth.uid())
    and status = (select p.status from public.profiles p where p.id = auth.uid())
  );

-- EVENTS & ASSIGNMENTS
drop policy if exists "events_admin_all" on public.events;
create policy "events_admin_all"
  on public.events for all
  using (public.is_active_admin())
  with check (public.is_active_admin());

drop policy if exists "events_employee_assigned_select" on public.events;
create policy "events_employee_assigned_select"
  on public.events for select
  using (
    public.is_active_user()
    and public.is_assigned_to_event(events.id)
  );

drop policy if exists "assignments_admin_all" on public.event_assignments;
create policy "assignments_admin_all"
  on public.event_assignments for all
  using (public.is_active_admin())
  with check (public.is_active_admin());

drop policy if exists "assignments_employee_select_same_event" on public.event_assignments;
create policy "assignments_employee_select_same_event"
  on public.event_assignments for select
  using (
    public.is_active_user()
    and public.is_assigned_to_event(event_assignments.event_id)
  );

-- ITEMS & STOCK LOGS
drop policy if exists "item_categories_select_active_users" on public.item_categories;
create policy "item_categories_select_active_users"
  on public.item_categories for select
  using (public.is_active_user());

drop policy if exists "item_categories_admin_all" on public.item_categories;
create policy "item_categories_admin_all"
  on public.item_categories for all
  using (public.is_active_admin())
  with check (public.is_active_admin());

drop policy if exists "items_select_active_users" on public.items;
create policy "items_select_active_users"
  on public.items for select
  using (public.is_active_user());

drop policy if exists "items_admin_write" on public.items;
create policy "items_admin_write"
  on public.items for all
  using (public.is_active_admin())
  with check (public.is_active_admin());

drop policy if exists "stock_logs_admin_all" on public.item_stock_logs;
create policy "stock_logs_admin_all"
  on public.item_stock_logs for all
  using (public.is_active_admin())
  with check (public.is_active_admin());

-- LOANS (Karyawan catat sendiri & kembalikan miliknya sendiri, serta PIC event boleh checklist)
drop policy if exists "loans_select_own_or_admin" on public.loans;
create policy "loans_select_own_or_admin"
  on public.loans for select
  using (
    public.is_active_admin()
    or (public.is_active_user() and (employee_id = auth.uid() or (event_id is not null and public.is_assigned_to_event(event_id))))
  );

drop policy if exists "loans_insert_own_or_admin" on public.loans;
create policy "loans_insert_own_or_admin"
  on public.loans for insert
  with check (
    public.is_active_admin()
    or (public.is_active_user() and employee_id = auth.uid())
  );

drop policy if exists "loans_update_own_return_or_admin" on public.loans;
create policy "loans_update_own_return_or_admin"
  on public.loans for update
  using (
    public.is_active_admin()
    or (public.is_active_user() and (employee_id = auth.uid() or (event_id is not null and public.is_event_pic(event_id))))
  )
  with check (
    public.is_active_admin()
    or (public.is_active_user() and (employee_id = auth.uid() or (event_id is not null and public.is_event_pic(event_id))))
  );

-- KEUANGAN & KLIEN (KHUSUS ADMIN - F-25)
drop policy if exists "clients_admin_only" on public.clients;
create policy "clients_admin_only"
  on public.clients for all
  using (public.is_active_admin())
  with check (public.is_active_admin());

drop policy if exists "budgets_admin_only" on public.budgets;
create policy "budgets_admin_only"
  on public.budgets for all
  using (public.is_active_admin())
  with check (public.is_active_admin());

drop policy if exists "budget_lines_admin_only" on public.budget_lines;
create policy "budget_lines_admin_only"
  on public.budget_lines for all
  using (public.is_active_admin())
  with check (public.is_active_admin());

drop policy if exists "event_transactions_admin_only" on public.event_transactions;
create policy "event_transactions_admin_only"
  on public.event_transactions for all
  using (public.is_active_admin())
  with check (public.is_active_admin());

drop policy if exists "invoices_admin_only" on public.invoices;
create policy "invoices_admin_only"
  on public.invoices for all
  using (public.is_active_admin())
  with check (public.is_active_admin());

drop policy if exists "invoice_lines_admin_only" on public.invoice_lines;
create policy "invoice_lines_admin_only"
  on public.invoice_lines for all
  using (public.is_active_admin())
  with check (public.is_active_admin());

drop policy if exists "payments_admin_only" on public.payments;
create policy "payments_admin_only"
  on public.payments for all
  using (public.is_active_admin())
  with check (public.is_active_admin());

drop policy if exists "notifications_admin_only" on public.notifications;
create policy "notifications_admin_only"
  on public.notifications for all
  using (public.is_active_admin())
  with check (public.is_active_admin());

-- -----------------------------------------------------------------------------
-- 8. HAK AKSES SCHEMA & TABEL (Prinsip Least Privilege + RLS aktif)
-- -----------------------------------------------------------------------------
grant usage on schema public to authenticated, service_role;
revoke all on all tables in schema public from anon;
revoke truncate, references, trigger on all tables in schema public from authenticated;

grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;
grant execute on all functions in schema public to authenticated;

grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
grant execute on all functions in schema public to service_role;

alter default privileges in schema public revoke all on tables from anon;
alter default privileges in schema public grant select, insert, update, delete on tables to authenticated;
alter default privileges in schema public grant usage, select on sequences to authenticated;
alter default privileges in schema public grant all on tables to service_role;
alter default privileges in schema public grant all on sequences to service_role;
alter default privileges in schema public grant execute on functions to authenticated, service_role;

-- -----------------------------------------------------------------------------
-- 9. VALIDASI INTEGRITAS & KEAMANAN TINGKAT DATABASE (CHECK CONSTRAINTS)
-- -----------------------------------------------------------------------------
do $$ begin
  alter table public.profiles
    add constraint profiles_wa_format_chk
    check (whatsapp_number ~ '^62[0-9]{8,15}$' or whatsapp_number = '62');
exception when duplicate_object then null; end $$;

do $$ begin
  alter table public.profiles
    add constraint profiles_name_len_chk
    check (length(trim(full_name)) between 2 and 120);
exception when duplicate_object then null; end $$;

do $$ begin
  alter table public.events
    add constraint events_time_order_chk
    check (ends_at >= starts_at);
exception when duplicate_object then null; end $$;

do $$ begin
  alter table public.items
    add constraint items_code_format_chk
    check (code ~ '^[A-Z0-9._-]{2,32}$');
exception when duplicate_object then null; end $$;
