-- Staj Radar uygulaması. Yalnızca yeni nesneler ekler; mevcut tablolara dokunmaz.

-- Kullanıcı başına tek belge: profil, takip, kontrol listesi
create table public.staj_app_users (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  doc jsonb not null check (jsonb_typeof(doc) = 'object' and octet_length(doc::text) < 1000000),
  updated_at timestamptz not null default now()
);
alter table public.staj_app_users enable row level security;
revoke all on public.staj_app_users from anon, authenticated;
grant select, insert, update, delete on public.staj_app_users to authenticated;
create policy staj_app_users_own on public.staj_app_users for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Herkese gösterilebilecek kaynaklar. Diğer kaynakları yalnızca staj_allowed listesindekiler görür.
create table public.staj_app_sources (source text primary key);
alter table public.staj_app_sources enable row level security;
revoke all on public.staj_app_sources from anon, authenticated;
insert into public.staj_app_sources values ('Arbeitnow');

-- İşveren ilanları: yönetici onaylamadan yayımlanmaz
create table public.staj_app_posts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  company text not null check (char_length(company) between 2 and 120),
  title text not null check (char_length(title) between 5 and 140),
  city text not null check (char_length(city) between 2 and 60),
  remote boolean not null default false,
  paid boolean,
  deadline date not null,
  apply text not null check (char_length(apply) <= 400 and (apply ~ '^https://[^\s]+$' or apply ~ '^[^\s@]+@[^\s@]+\.[^\s@]+$')),
  body text not null check (char_length(body) between 40 and 3000),
  status text not null default 'bekliyor' check (status in ('bekliyor', 'yayinda', 'reddedildi')),
  created_at timestamptz not null default now()
);
create index on public.staj_app_posts (user_id);
alter table public.staj_app_posts enable row level security;
revoke all on public.staj_app_posts from anon, authenticated;
grant select, delete on public.staj_app_posts to authenticated;
create policy staj_app_posts_read on public.staj_app_posts for select to authenticated using (user_id = (select auth.uid()));
create policy staj_app_posts_del on public.staj_app_posts for delete to authenticated using (user_id = (select auth.uid()));

create table public.staj_app_reports (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  job_id text not null check (char_length(job_id) <= 100),
  title text not null check (char_length(title) <= 300),
  reason text not null check (char_length(reason) between 2 and 300),
  created_at timestamptz not null default now(),
  unique (user_id, job_id)
);
alter table public.staj_app_reports enable row level security;
revoke all on public.staj_app_reports from anon, authenticated;

create function public.staj_app_feed() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_full boolean := public.staj_is_allowed(); v_jobs jsonb; v_posts jsonb; v_updated text;
begin
  select data->'meta'->>'updated' into v_updated from public.staj_state where id = 1;
  select jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
      'id', v->'id', 'title', v->'title', 'company', v->'company', 'location', v->'location', 'city', v->'city',
      'country', v->'country', 'url', v->'url', 'deadline', v->'deadline', 'tags', v->'tags', 'source', v->'source',
      'first_seen', v->'first_seen', 'snippet', left(v->>'snippet', 320))))
    into v_jobs
    from public.staj_state s, jsonb_each(s.data->'jobs') e(k, v)
    where s.id = 1
      and (v->>'last_seen')::timestamptz > v_updated::timestamptz - interval '10 days'
      and (v_full or v->>'source' in (select source from public.staj_app_sources));
  select jsonb_agg(jsonb_build_object(
      'id', 'post:' || id, 'title', title, 'company', company, 'location', city, 'city', city, 'country', 'TR',
      'url', case when apply like 'https://%' then apply else 'mailto:' || apply end, 'deadline', deadline,
      'tags', case when remote then '["uzaktan"]'::jsonb else '[]'::jsonb end, 'source', 'Staj Radar',
      'first_seen', created_at, 'snippet', body, 'paid', paid, 'direct', true))
    into v_posts
    from public.staj_app_posts
    where status = 'yayinda' and deadline >= (now() at time zone 'Europe/Istanbul')::date;
  return jsonb_build_object('updated', v_updated, 'full', v_full,
    'admin', public.staj_is_admin(), 'jobs', coalesce(v_posts, '[]'::jsonb) || coalesce(v_jobs, '[]'::jsonb));
end $$;

create function public.staj_app_post(p jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_id uuid; v_uid uuid := auth.uid(); v_day date := (now() at time zone 'Europe/Istanbul')::date;
begin
  if v_uid is null then raise exception 'Giriş gerekli'; end if;
  if (select count(*) from public.staj_app_posts where user_id = v_uid and status = 'bekliyor') >= 5 then
    raise exception 'Onay bekleyen en fazla 5 ilanın olabilir';
  end if;
  if (p->>'deadline')::date not between v_day and v_day + 180 then
    raise exception 'Son başvuru tarihi bugünden itibaren 180 gün içinde olmalı';
  end if;
  insert into public.staj_app_posts (user_id, company, title, city, remote, paid, deadline, apply, body)
  values (v_uid, trim(p->>'company'), trim(p->>'title'), trim(p->>'city'), coalesce((p->>'remote')::boolean, false),
          (p->>'paid')::boolean, (p->>'deadline')::date, trim(p->>'apply'), trim(p->>'body'))
  returning id into v_id;
  return v_id;
end $$;

create function public.staj_app_report(p_job text, p_title text, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Giriş gerekli'; end if;
  if (select count(*) from public.staj_app_reports where user_id = auth.uid() and created_at > now() - interval '1 day') >= 20 then
    raise exception 'Bugünlük bildirim sınırına ulaştın';
  end if;
  insert into public.staj_app_reports (user_id, job_id, title, reason) values (auth.uid(), p_job, p_title, p_reason)
  on conflict (user_id, job_id) do update set reason = excluded.reason, created_at = now();
end $$;

create function public.staj_app_admin() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.staj_is_admin() then raise exception 'yetkisiz'; end if;
  return jsonb_build_object(
    'users', (select count(*) from public.staj_app_users),
    'posts', coalesce((select jsonb_agg(to_jsonb(x) - 'user_id' order by x.created_at) from public.staj_app_posts x where status = 'bekliyor'), '[]'::jsonb),
    'reports', coalesce((select jsonb_agg(to_jsonb(r) - 'user_id' order by r.created_at desc) from (select * from public.staj_app_reports order by created_at desc limit 50) r), '[]'::jsonb));
end $$;

create function public.staj_app_admin_decide(p_id uuid, p_ok boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.staj_is_admin() then raise exception 'yetkisiz'; end if;
  update public.staj_app_posts set status = case when p_ok then 'yayinda' else 'reddedildi' end where id = p_id;
end $$;

-- Uygulama verilerini siler. Giriş hesabı aynı projedeki diğer sitelerle ortak olduğu için ona dokunmaz.
create function public.staj_app_delete_me() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Giriş gerekli'; end if;
  delete from public.staj_app_reports where user_id = auth.uid();
  delete from public.staj_app_posts where user_id = auth.uid();
  delete from public.staj_app_users where user_id = auth.uid();
end $$;

revoke all on function public.staj_app_feed(), public.staj_app_post(jsonb), public.staj_app_report(text, text, text),
  public.staj_app_admin(), public.staj_app_admin_decide(uuid, boolean), public.staj_app_delete_me() from public, anon, authenticated;
grant execute on function public.staj_app_feed() to anon, authenticated;
grant execute on function public.staj_app_post(jsonb), public.staj_app_report(text, text, text), public.staj_app_admin(),
  public.staj_app_admin_decide(uuid, boolean), public.staj_app_delete_me() to authenticated;
