create table if not exists public.app_admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.app_admins enable row level security;
revoke all on public.app_admins from anon, authenticated;
grant select on public.app_admins to authenticated;
drop policy if exists "Admins can read their own role" on public.app_admins;
create policy "Admins can read their own role" on public.app_admins for select to authenticated
  using (user_id = auth.uid());

create or replace function public.is_app_admin()
returns boolean language sql stable security definer
set search_path = pg_catalog, public, auth
as $$ select exists(select 1 from public.app_admins where user_id = auth.uid()) $$;
revoke all on function public.is_app_admin() from public, anon;
grant execute on function public.is_app_admin() to authenticated;

create or replace function public.admin_overview()
returns jsonb language plpgsql stable security definer
set search_path = pg_catalog, public, auth
as $$
declare result jsonb;
begin
  if not public.is_app_admin() then raise exception 'Administrator access required' using errcode = '42501'; end if;
  select jsonb_build_object(
    'members', (select count(*) from auth.users),
    'recentMembers', (select count(*) from auth.users where created_at >= now() - interval '30 days'),
    'recentSignIns', (select count(*) from auth.users where last_sign_in_at >= now() - interval '15 minutes'),
    'quotations', (select count(*) from public.workspace_data w cross join lateral jsonb_array_elements(case when jsonb_typeof(w.payload->'docs')='array' then w.payload->'docs' else '[]'::jsonb end) d where d->>'type'='Quotation'),
    'invoices', (select count(*) from public.workspace_data w cross join lateral jsonb_array_elements(case when jsonb_typeof(w.payload->'docs')='array' then w.payload->'docs' else '[]'::jsonb end) d where d->>'type'='Invoice'),
    'savedRecords', coalesce((select sum(
      coalesce(jsonb_array_length(case when jsonb_typeof(payload->'customers')='array' then payload->'customers' else '[]'::jsonb end),0) +
      coalesce(jsonb_array_length(case when jsonb_typeof(payload->'docs')='array' then payload->'docs' else '[]'::jsonb end),0) +
      coalesce(jsonb_array_length(case when jsonb_typeof(payload->'payments')='array' then payload->'payments' else '[]'::jsonb end),0) +
      coalesce(jsonb_array_length(case when jsonb_typeof(payload->'work')='array' then payload->'work' else '[]'::jsonb end),0)
    ) from public.workspace_data),0)
  ) into result;
  return result;
end; $$;
revoke all on function public.admin_overview() from public, anon;
grant execute on function public.admin_overview() to authenticated;

create or replace function public.admin_members()
returns table(user_id uuid,email text,created_at timestamptz,last_sign_in_at timestamptz,account_status text,quotation_count bigint,bill_count bigint,saved_record_count bigint)
language plpgsql stable security definer set search_path = pg_catalog, public, auth
as $$
begin
  if not public.is_app_admin() then raise exception 'Administrator access required' using errcode = '42501'; end if;
  return query select u.id, u.email::text, u.created_at, u.last_sign_in_at,
    case when u.email_confirmed_at is null then 'Email pending' when u.banned_until is not null and u.banned_until > now() then 'Suspended' else 'Active' end,
    (select count(*) from jsonb_array_elements(case when jsonb_typeof(w.payload->'docs')='array' then w.payload->'docs' else '[]'::jsonb end) d where d->>'type'='Quotation'),
    (select count(*) from jsonb_array_elements(case when jsonb_typeof(w.payload->'docs')='array' then w.payload->'docs' else '[]'::jsonb end) d where d->>'type'='Invoice'),
    (select count(*) from jsonb_array_elements(case when jsonb_typeof(w.payload->'customers')='array' then w.payload->'customers' else '[]'::jsonb end)) +
    (select count(*) from jsonb_array_elements(case when jsonb_typeof(w.payload->'docs')='array' then w.payload->'docs' else '[]'::jsonb end)) +
    (select count(*) from jsonb_array_elements(case when jsonb_typeof(w.payload->'payments')='array' then w.payload->'payments' else '[]'::jsonb end)) +
    (select count(*) from jsonb_array_elements(case when jsonb_typeof(w.payload->'work')='array' then w.payload->'work' else '[]'::jsonb end))
  from auth.users u left join public.workspace_data w on w.owner_id=u.id order by u.created_at desc;
end; $$;
revoke all on function public.admin_members() from public, anon;
grant execute on function public.admin_members() to authenticated;

create or replace function public.admin_activity()
returns table(activity_at timestamptz,email text,activity text)
language plpgsql stable security definer set search_path = pg_catalog, public, auth
as $$
begin
  if not public.is_app_admin() then raise exception 'Administrator access required' using errcode = '42501'; end if;
  return query
    (select u.created_at,u.email::text,'Account registered'::text from auth.users u order by u.created_at desc limit 20)
    union all
    (select u.last_sign_in_at,u.email::text,'Recent sign-in'::text from auth.users u where u.last_sign_in_at is not null order by u.last_sign_in_at desc limit 20)
    union all
    (select (d->>'createdAt')::timestamptz,u.email::text,case when d->>'type'='Invoice' then 'Bill created' else 'Quotation created' end
      from public.workspace_data w join auth.users u on u.id=w.owner_id cross join lateral jsonb_array_elements(case when jsonb_typeof(w.payload->'docs')='array' then w.payload->'docs' else '[]'::jsonb end) d
      where d->>'createdAt' is not null order by (d->>'createdAt')::timestamptz desc limit 40)
    order by 1 desc limit 50;
end; $$;
revoke all on function public.admin_activity() from public, anon;
grant execute on function public.admin_activity() to authenticated;
