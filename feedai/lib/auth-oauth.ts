import { makeRedirectUri } from 'expo-auth-session';
import * as QueryParams from 'expo-auth-session/build/QueryParams';
import * as WebBrowser from 'expo-web-browser';

import { getSupabase, isSupabaseConfigured } from '@/lib/supabase';

WebBrowser.maybeCompleteAuthSession();

export type OAuthProvider = 'google' | 'apple' | 'facebook';

const PROVIDER_LABELS: Record<OAuthProvider, string> = {
  google: 'Google',
  apple: 'Apple',
  facebook: 'Meta (Facebook)',
};

export function getOAuthProviderLabel(provider: OAuthProvider): string {
  return PROVIDER_LABELS[provider];
}

async function createSessionFromUrl(url: string): Promise<void> {
  const supabase = getSupabase();
  if (!supabase) return;

  const { params, errorCode } = QueryParams.getQueryParams(url);
  if (errorCode) {
    throw new Error(String(errorCode));
  }

  const accessToken = params.access_token;
  const refreshToken = params.refresh_token;
  if (!accessToken) {
    throw new Error('Connexion annulée ou session invalide.');
  }

  const { error } = await supabase.auth.setSession({
    access_token: accessToken,
    refresh_token: refreshToken ?? '',
  });
  if (error) throw error;
}

export async function signInWithOAuth(provider: OAuthProvider): Promise<void> {
  if (!isSupabaseConfigured) {
    throw new Error(
      'Supabase non configuré. Ajoute EXPO_PUBLIC_SUPABASE_URL et EXPO_PUBLIC_SUPABASE_ANON_KEY dans feedai/.env',
    );
  }

  const supabase = getSupabase();
  if (!supabase) {
    throw new Error('Client Supabase indisponible.');
  }

  const redirectTo = makeRedirectUri({ scheme: 'feedai', path: 'auth/callback' });

  const { data, error } = await supabase.auth.signInWithOAuth({
    provider,
    options: {
      redirectTo,
      skipBrowserRedirect: true,
    },
  });

  if (error) throw error;
  if (!data.url) {
    throw new Error('Impossible d’ouvrir la page de connexion.');
  }

  const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
  if (result.type !== 'success') {
    throw new Error('Connexion annulée.');
  }

  await createSessionFromUrl(result.url);
}

export async function signOut(): Promise<void> {
  const supabase = getSupabase();
  if (!supabase) return;
  const { error } = await supabase.auth.signOut();
  if (error) throw error;
}
