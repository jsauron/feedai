-- FeedAI: persist legal/email consent captured during email signup.
-- Keeps the profile row coherent even when email confirmation delays the client-side upsert.

create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  marketing_enabled boolean := lower(coalesce(new.raw_user_meta_data ->> 'marketing_consent', 'false')) = 'true';
  terms_accepted boolean := lower(coalesce(new.raw_user_meta_data ->> 'terms_accepted', 'false')) = 'true';
  privacy_accepted boolean := lower(coalesce(new.raw_user_meta_data ->> 'privacy_accepted', 'false')) = 'true';
  onboarding_done boolean := lower(coalesce(new.raw_user_meta_data ->> 'onboarding_completed', 'false')) = 'true';
begin
  insert into public.profiles (
    id,
    email,
    full_name,
    avatar_url,
    provider,
    marketing_consent,
    marketing_consent_at,
    terms_accepted_at,
    privacy_accepted_at,
    onboarding_completed,
    acquisition_source,
    created_at,
    updated_at
  )
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name'),
    coalesce(new.raw_user_meta_data ->> 'avatar_url', new.raw_user_meta_data ->> 'picture'),
    coalesce(new.raw_app_meta_data ->> 'provider', 'email'),
    marketing_enabled,
    case when marketing_enabled then timezone('utc', now()) else null end,
    case when terms_accepted then timezone('utc', now()) else null end,
    case when privacy_accepted then timezone('utc', now()) else null end,
    onboarding_done,
    coalesce(new.raw_user_meta_data ->> 'acquisition_source', 'mobile_app'),
    timezone('utc', now()),
    timezone('utc', now())
  )
  on conflict (id) do update
  set
    email = excluded.email,
    full_name = coalesce(public.profiles.full_name, excluded.full_name),
    avatar_url = coalesce(public.profiles.avatar_url, excluded.avatar_url),
    provider = coalesce(public.profiles.provider, excluded.provider),
    marketing_consent = excluded.marketing_consent,
    marketing_consent_at = excluded.marketing_consent_at,
    terms_accepted_at = coalesce(public.profiles.terms_accepted_at, excluded.terms_accepted_at),
    privacy_accepted_at = coalesce(public.profiles.privacy_accepted_at, excluded.privacy_accepted_at),
    onboarding_completed = public.profiles.onboarding_completed or excluded.onboarding_completed,
    acquisition_source = coalesce(public.profiles.acquisition_source, excluded.acquisition_source),
    updated_at = timezone('utc', now());
  return new;
end;
$$;
