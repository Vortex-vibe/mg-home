create extension if not exists pgcrypto;

create table public.businesses (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null unique references auth.users(id) on delete cascade,
  name text not null default 'My Business', owner_name text not null default '',
  phone text not null default '', email text not null default '', address text not null default '',
  gstin text, default_gst numeric(5,2) not null default 18 check(default_gst between 0 and 100),
  quotation_prefix text not null default 'QTN', invoice_prefix text not null default 'INV',
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.workspace_data (
  owner_id uuid primary key references auth.users(id) on delete cascade,
  payload jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
alter table public.workspace_data enable row level security;
create policy "Users manage their workspace data" on public.workspace_data for all to authenticated
 using(owner_id=auth.uid()) with check(owner_id=auth.uid());
grant select, insert, update, delete on public.workspace_data to authenticated;
create table public.customers (
  id uuid primary key default gen_random_uuid(), business_id uuid not null references public.businesses(id) on delete cascade,
  name text not null, phone text not null default '', email text not null default '', address text not null default '',
  site_address text not null default '', gstin text, notes text not null default '', archived_at timestamptz,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index customers_business_name_idx on public.customers(business_id,name);
create table public.documents (
  id uuid primary key default gen_random_uuid(), business_id uuid not null references public.businesses(id) on delete cascade,
  customer_id uuid references public.customers(id) on delete set null, document_number text not null,
  document_type text not null check(document_type in ('quotation','invoice')), status text not null default 'draft',
  document_date date not null default current_date, due_date date, customer_name text not null,
  discount numeric(14,2) not null default 0 check(discount>=0), gst_rate numeric(5,2) not null default 18 check(gst_rate between 0 and 100),
  subtotal numeric(14,2) not null default 0, tax_total numeric(14,2) not null default 0, grand_total numeric(14,2) not null default 0,
  notes text not null default '', converted_from uuid references public.documents(id) on delete set null,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique(business_id,document_number)
);
create index documents_business_date_idx on public.documents(business_id,document_date desc);
create table public.document_items (
  id uuid primary key default gen_random_uuid(), document_id uuid not null references public.documents(id) on delete cascade,
  item_order integer not null default 0, name text not null, description text not null default '', material text not null default '',
  width numeric(12,4) not null default 0, height numeric(12,4) not null default 0, measurement_unit text not null default 'in',
  quantity numeric(12,3) not null default 1 check(quantity>0), area_sqft numeric(14,4) not null default 0,
  rate numeric(14,2) not null default 0, amount numeric(14,2) not null default 0, hsn_sac text,
  created_at timestamptz not null default now()
);
create table public.payments (
  id uuid primary key default gen_random_uuid(), business_id uuid not null references public.businesses(id) on delete cascade,
  document_id uuid not null references public.documents(id) on delete restrict, receipt_number text not null,
  amount numeric(14,2) not null check(amount>0), payment_date date not null default current_date,
  method text not null default 'Other', reference text not null default '', idempotency_key uuid not null default gen_random_uuid(),
  created_at timestamptz not null default now(), unique(business_id,receipt_number), unique(business_id,idempotency_key)
);
create index payments_business_date_idx on public.payments(business_id,payment_date desc);
create table public.work_orders (
  id uuid primary key default gen_random_uuid(), business_id uuid not null references public.businesses(id) on delete cascade,
  document_id uuid references public.documents(id) on delete set null, title text not null, status text not null default 'planning',
  due_date date, progress smallint not null default 0 check(progress between 0 and 100),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.materials (
  id uuid primary key default gen_random_uuid(), business_id uuid not null references public.businesses(id) on delete cascade,
  name text not null, category text not null default '', unit text not null default 'sq.ft', rate numeric(14,2) not null default 0,
  notes text not null default '', created_at timestamptz not null default now(), unique(business_id,name)
);
create table public.document_sequences (
  business_id uuid not null references public.businesses(id) on delete cascade,
  document_type text not null check(document_type in ('quotation','invoice','receipt')),
  last_value bigint not null default 0 check(last_value>=0), primary key(business_id,document_type)
);

create or replace function public.is_business_owner(target_business uuid)
returns boolean language sql stable security definer set search_path=public
as $$ select exists(select 1 from public.businesses b where b.id=target_business and b.owner_id=auth.uid()) $$;
revoke all on function public.is_business_owner(uuid) from public;
grant execute on function public.is_business_owner(uuid) to authenticated;

alter table public.businesses enable row level security;
create policy "Owners manage their business" on public.businesses for all to authenticated using(owner_id=auth.uid()) with check(owner_id=auth.uid());
do $$ declare t text; begin
  foreach t in array array['customers','documents','payments','work_orders','materials','document_sequences'] loop
    execute format('alter table public.%I enable row level security',t);
    execute format('create policy "Business owners manage %I" on public.%I for all to authenticated using(public.is_business_owner(business_id)) with check(public.is_business_owner(business_id))',t,t);
  end loop;
end $$;
alter table public.document_items enable row level security;
create policy "Owners manage document items" on public.document_items for all to authenticated
 using(exists(select 1 from public.documents d where d.id=document_id and public.is_business_owner(d.business_id)))
 with check(exists(select 1 from public.documents d where d.id=document_id and public.is_business_owner(d.business_id)));

create or replace function public.create_business_for_new_user()
returns trigger language plpgsql security definer set search_path=public
as $$ begin
 insert into public.businesses(owner_id,name,owner_name,email)
 values(new.id,coalesce(new.raw_user_meta_data->>'business_name','My Business'),coalesce(new.raw_user_meta_data->>'owner_name',''),coalesce(new.email,''));
 return new;
end $$;
create trigger on_auth_user_business_created after insert on auth.users for each row execute function public.create_business_for_new_user();
