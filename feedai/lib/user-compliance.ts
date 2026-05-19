import type { User } from '@supabase/supabase-js';

import { getSupabase } from '@/lib/supabase';

export type ProfileComplianceRow = {
  id: string;
  email: string | null;
  full_name: string | null;
  avatar_url: string | null;
  provider: string | null;
  marketing_consent: boolean;
  marketing_consent_at: string | null;
  terms_accepted_at: string | null;
  privacy_accepted_at: string | null;
  onboarding_completed: boolean;
  acquisition_source: string | null;
  country: string | null;
  plan: string;
  subscription_status: string;
  last_seen_at: string | null;
  created_at: string;
  updated_at: string;
};

type UpsertProfileInput = {
  user: User;
  provider?: string | null;
  marketingConsent?: boolean;
  termsAcceptedAt?: string | null;
  privacyAcceptedAt?: string | null;
  onboardingCompleted?: boolean;
  acquisitionSource?: string | null;
};

function firstText(...values: unknown[]): string | null {
  for (const value of values) {
    if (typeof value === 'string' && value.trim()) return value.trim();
  }
  return null;
}

export async function upsertProfileCompliance(input: UpsertProfileInput): Promise<void> {
  const supabase = getSupabase();
  if (!supabase) return;

  const metadata = (input.user.user_metadata ?? {}) as Record<string, unknown>;
  const appMeta = (input.user.app_metadata ?? {}) as Record<string, unknown>;
  const now = new Date().toISOString();
  const marketingConsent = input.marketingConsent ?? false;

  const payload = {
    id: input.user.id,
    email: input.user.email ?? firstText(metadata.email),
    full_name: firstText(metadata.full_name, metadata.name),
    avatar_url: firstText(metadata.avatar_url, metadata.picture),
    provider: input.provider ?? firstText(appMeta.provider) ?? 'email',
    marketing_consent: marketingConsent,
    marketing_consent_at: marketingConsent ? now : null,
    terms_accepted_at: input.termsAcceptedAt ?? null,
    privacy_accepted_at: input.privacyAcceptedAt ?? null,
    onboarding_completed: input.onboardingCompleted ?? false,
    acquisition_source: input.acquisitionSource ?? 'mobile_app',
    last_seen_at: now,
  };

  const { error } = await supabase.from('profiles').upsert(payload, { onConflict: 'id' });
  if (error) {
    throw new Error(`Impossible de synchroniser le profil: ${error.message}`);
  }
}

export async function fetchMyProfileCompliance(): Promise<ProfileComplianceRow | null> {
  const supabase = getSupabase();
  if (!supabase) return null;

  const { data: auth } = await supabase.auth.getUser();
  const userId = auth.user?.id;
  if (!userId) return null;

  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .maybeSingle<ProfileComplianceRow>();
  if (error) throw new Error(error.message);
  return data ?? null;
}

export async function setMarketingConsent(enabled: boolean): Promise<void> {
  const supabase = getSupabase();
  if (!supabase) return;

  const { data: auth } = await supabase.auth.getUser();
  const user = auth.user;
  const userId = user?.id;
  if (!userId) throw new Error('Session manquante.');

  const now = new Date().toISOString();
  const { error } = await supabase
    .from('profiles')
    .upsert({
      id: userId,
      email: user.email ?? null,
      marketing_consent: enabled,
      marketing_consent_at: enabled ? now : null,
      last_seen_at: now,
    }, { onConflict: 'id' });
  if (error) throw new Error(error.message);

  const { error: authError } = await supabase.auth.updateUser({
    data: {
      marketing_consent: enabled,
      marketing_consent_at: enabled ? now : null,
    },
  });
  if (authError) throw new Error(authError.message);
}

export async function touchLastSeen(): Promise<void> {
  const supabase = getSupabase();
  if (!supabase) return;
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user?.id) return;
  await supabase
    .from('profiles')
    .update({ last_seen_at: new Date().toISOString() })
    .eq('id', auth.user.id);
}
