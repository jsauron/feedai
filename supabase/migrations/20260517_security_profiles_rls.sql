-- FeedAI: base sécurité / RGPD / isolation par compte
-- Idempotent migration for Supabase.

create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  full_name text,
  avatar_url text,
  provider text,
  marketing_consent boolean not null default false,
  marketing_consent_at timestamptz null,
  terms_accepted_at timestamptz null,
  privacy_accepted_at timestamptz null,
  onboarding_completed boolean not null default false,
  acquisition_source text null,
  country text null,
  plan text not null default 'free',
  subscription_status text not null default 'inactive',
  last_seen_at timestamptz null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create or replace function public.tg_set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end;
$$;

drop trigger if exists set_profiles_updated_at on public.profiles;
create trigger set_profiles_updated_at
before update on public.profiles
for each row execute function public.tg_set_updated_at();

alter table public.profiles enable row level security;

drop policy if exists profiles_select_own on public.profiles;
drop policy if exists profiles_insert_own on public.profiles;
drop policy if exists profiles_update_own on public.profiles;
drop policy if exists profiles_delete_own on public.profiles;

create policy profiles_select_own
on public.profiles
for select
using (id = auth.uid());

create policy profiles_insert_own
on public.profiles
for insert
with check (id = auth.uid());

create policy profiles_update_own
on public.profiles
for update
using (id = auth.uid())
with check (id = auth.uid());

create policy profiles_delete_own
on public.profiles
for delete
using (id = auth.uid());

create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (
    id,
    email,
    full_name,
    avatar_url,
    provider,
    created_at,
    updated_at
  )
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name'),
    coalesce(new.raw_user_meta_data ->> 'avatar_url', new.raw_user_meta_data ->> 'picture'),
    coalesce(new.raw_app_meta_data ->> 'provider', 'email'),
    timezone('utc', now()),
    timezone('utc', now())
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_auth_user();

do $$
declare
  tbl text;
  tables text[] := array[
    'feeds',
    'feed_items',
    'photos',
    'analyses',
    'captions',
    'schedules',
    'notifications',
    'usage_logs'
  ];
begin
  foreach tbl in array tables loop
    if exists (
      select 1
      from information_schema.tables
      where table_schema = 'public'
        and table_name = tbl
    ) then
      execute format(
        'alter table public.%I add column if not exists user_id uuid references auth.users(id) on delete cascade',
        tbl
      );

      execute format(
        'create index if not exists idx_%I_user_id on public.%I (user_id)',
        tbl,
        tbl
      );

      execute format('alter table public.%I enable row level security', tbl);

      execute format('drop policy if exists %I on public.%I', tbl || '_select_own', tbl);
      execute format('drop policy if exists %I on public.%I', tbl || '_insert_own', tbl);
      execute format('drop policy if exists %I on public.%I', tbl || '_update_own', tbl);
      execute format('drop policy if exists %I on public.%I', tbl || '_delete_own', tbl);

      execute format(
        'create policy %I on public.%I for select using (user_id = auth.uid())',
        tbl || '_select_own',
        tbl
      );
      execute format(
        'create policy %I on public.%I for insert with check (user_id = auth.uid())',
        tbl || '_insert_own',
        tbl
      );
      execute format(
        'create policy %I on public.%I for update using (user_id = auth.uid()) with check (user_id = auth.uid())',
        tbl || '_update_own',
        tbl
      );
      execute format(
        'create policy %I on public.%I for delete using (user_id = auth.uid())',
        tbl || '_delete_own',
        tbl
      );
    end if;
  end loop;
end;
$$;
