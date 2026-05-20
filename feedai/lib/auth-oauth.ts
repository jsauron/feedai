import { makeRedirectUri } from 'expo-auth-session';
import * as QueryParams from 'expo-auth-session/build/QueryParams';
import * as AppleAuthentication from 'expo-apple-authentication';
import Constants from 'expo-constants';
import * as Crypto from 'expo-crypto';
import * as Linking from 'expo-linking';
import { Platform } from 'react-native';
import * as WebBrowser from 'expo-web-browser';
import type { User } from '@supabase/supabase-js';

import { getSupabase, isSupabaseConfigured } from '@/lib/supabase';

WebBrowser.maybeCompleteAuthSession();

const LOCAL_HOST_MARKERS = ['local' + 'host', '127' + '.0.0.1'];
const handledAuthCallbacks = new Set<string>();

/**
 * URL de retour OAuth vers l’app (Expo Go = exp://IP:port/--/auth/callback).
 * À autoriser dans Supabase → Auth → URL Configuration → Redirect URLs (+ `exp://**`).
 */
export function getOAuthRedirectUri(): string {
  const inExpoGo = Constants.appOwnership === 'expo';

  const uri = inExpoGo
    ? Linking.createURL('/auth/callback')
    : makeRedirectUri({
        scheme: 'feedai',
        path: 'auth/callback',
        preferLocalhost: false,
      });

  return uri;
}

export function assertOAuthRedirectReachable(redirectUri: string): void {
  if (!LOCAL_HOST_MARKERS.some((marker) => redirectUri.toLowerCase().includes(marker))) return;

  throw new Error(
    'La connexion est momentanément indisponible. Réessaie dans un instant.',
  );
}

export type OAuthProvider = 'google' | 'apple';

const PROVIDER_LABELS: Record<OAuthProvider, string> = {
  google: 'Google',
  apple: 'Apple',
};

export function getOAuthProviderLabel(provider: OAuthProvider): string {
  return PROVIDER_LABELS[provider];
}

/** Termine la connexion à partir de l’URL de callback (navigateur ou deep link). */
type CompleteAuthOptions = {
  /**
   * Autorise le fallback implicite access_token/refresh_token.
   * Ne doit être activé que pour l'URL issue de WebBrowser.openAuthSessionAsync,
   * jamais pour un deep link callback reçu passivement.
   */
  allowTokenSession?: boolean;
};

/** Termine la connexion à partir de l’URL de callback (navigateur ou deep link). */
export async function completeAuthSessionFromUrl(
  url: string,
  options?: CompleteAuthOptions,
): Promise<void> {
  const supabase = getSupabase();
  if (!supabase) return;

  const { params, errorCode } = QueryParams.getQueryParams(url);
  if (errorCode) {
    throw new Error(String(errorCode));
  }

  const callbackKey =
    typeof params.code === 'string'
      ? `code:${params.code}`
      : typeof params.access_token === 'string'
        ? `token:${params.access_token.slice(0, 24)}`
        : null;
  if (callbackKey) {
    if (handledAuthCallbacks.has(callbackKey)) return;
    handledAuthCallbacks.add(callbackKey);
    if (handledAuthCallbacks.size > 120) {
      handledAuthCallbacks.clear();
      handledAuthCallbacks.add(callbackKey);
    }
  }

  if (params.code) {
    const { error } = await supabase.auth.exchangeCodeForSession(params.code);
    if (error) throw error;
    return;
  }

  if (!options?.allowTokenSession) {
    throw new Error('Connexion interrompue. Réessaie.');
  }

  const accessToken = params.access_token;
  const refreshToken = params.refresh_token;
  if (!accessToken) {
    throw new Error('Connexion interrompue. Réessaie.');
  }

  const { error } = await supabase.auth.setSession({
    access_token: accessToken,
    refresh_token: refreshToken ?? '',
  });
  if (error) throw error;
}

/** Apple natif iOS (pas de Safari) — recommandé sur iPhone / Expo Go. */
async function signInWithAppleNative(): Promise<void> {
  const supabase = getSupabase();
  if (!supabase) {
    throw new Error('Connexion momentanément indisponible.');
  }

  const rawNonce = Crypto.randomUUID();
  const hashedNonce = await Crypto.digestStringAsync(
    Crypto.CryptoDigestAlgorithm.SHA256,
    rawNonce,
  );

  const credential = await AppleAuthentication.signInAsync({
    requestedScopes: [
      AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
      AppleAuthentication.AppleAuthenticationScope.EMAIL,
    ],
    nonce: hashedNonce,
  });

  if (!credential.identityToken) {
    throw new Error('Connexion Apple indisponible pour le moment.');
  }

  const { data, error } = await supabase.auth.signInWithIdToken({
    provider: 'apple',
    token: credential.identityToken,
    nonce: rawNonce,
  });
  if (error) throw error;

  if (data.user) {
    const metadata: Record<string, string | undefined> = {
      apple_user_id: credential.user,
    };

    if (credential.fullName) {
      const given = credential.fullName.givenName ?? '';
      const family = credential.fullName.familyName ?? '';
      const fullName = [given, family].filter(Boolean).join(' ').trim();
      if (fullName && !data.user.user_metadata?.full_name) {
        metadata.full_name = fullName;
        metadata.given_name = given || undefined;
        metadata.family_name = family || undefined;
      }
    }

    await supabase.auth.updateUser({ data: metadata });
  }
}

function getAppleUserId(user: User | null | undefined): string | null {
  const metadata = user?.user_metadata as Record<string, unknown> | undefined;
  const fromMetadata = metadata?.apple_user_id;
  if (typeof fromMetadata === 'string' && fromMetadata) return fromMetadata;

  const identities = user?.identities ?? [];
  const appleIdentity = identities.find((identity) => identity.provider === 'apple');
  return appleIdentity?.id ?? null;
}

export async function getAppleAuthorizationCodeForAccountDeletion(
  user: User | null | undefined,
): Promise<string | null> {
  if (Platform.OS !== 'ios') return null;
  const appleUserId = getAppleUserId(user);
  if (!appleUserId) return null;

  const available = await AppleAuthentication.isAvailableAsync();
  if (!available) return null;

  const credential = await AppleAuthentication.refreshAsync({ user: appleUserId });
  return credential.authorizationCode ?? null;
}

/** Connexion Apple : natif sur iOS, OAuth web sur Android. */
export async function signInWithApple(): Promise<void> {
  if (!isSupabaseConfigured) {
    throw new Error('Connexion Apple temporairement indisponible.');
  }

  if (Platform.OS === 'ios') {
    const available = await AppleAuthentication.isAvailableAsync();
    if (available) {
      if (__DEV__) {
        console.info('[FeedAI OAuth] Apple — connexion native (sans Safari)');
      }
      try {
        await signInWithAppleNative();
        return;
      } catch (e) {
        if (
          e &&
          typeof e === 'object' &&
          'code' in e &&
          e.code === 'ERR_REQUEST_CANCELED'
        ) {
          throw new Error('Connexion annulée.');
        }
        if (__DEV__) {
          console.warn('[FeedAI OAuth] Apple natif échoué, repli OAuth web', e);
        }
      }
    }
  }

  await signInWithOAuthWeb('apple');
}

async function signInWithOAuthWeb(provider: OAuthProvider): Promise<void> {
  if (!isSupabaseConfigured) {
    throw new Error(`Connexion ${getOAuthProviderLabel(provider)} temporairement indisponible.`);
  }

  const supabase = getSupabase();
  if (!supabase) {
    throw new Error('Connexion momentanément indisponible.');
  }

  const redirectTo = getOAuthRedirectUri();
  assertOAuthRedirectReachable(redirectTo);
  if (__DEV__) {
    console.info('[FeedAI OAuth] redirectTo =', redirectTo);
    console.info(
      '[FeedAI OAuth] Supabase Redirect URLs doit contenir :',
      redirectTo,
      '+ feedai://auth/callback + exp://**',
    );
  }

  const { data, error } = await supabase.auth.signInWithOAuth({
    provider,
    options: {
      redirectTo,
      skipBrowserRedirect: true,
      ...(provider === 'google'
        ? {
            queryParams: {
              prompt: 'select_account',
            },
          }
        : {}),
    },
  });

  if (error) throw error;
  if (!data.url) {
    throw new Error('Impossible d’ouvrir la page de connexion.');
  }

  const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo, {
    preferEphemeralSession: false,
  });

  if (__DEV__) {
    console.info('[FeedAI OAuth] WebBrowser result:', result.type);
  }

  if (result.type !== 'success') {
    throw new Error('Connexion interrompue. Réessaie.');
  }

  await completeAuthSessionFromUrl(result.url, { allowTokenSession: true });
}

export async function signInWithOAuth(provider: OAuthProvider): Promise<void> {
  if (provider === 'apple') {
    return signInWithApple();
  }
  return signInWithOAuthWeb(provider);
}

/** Message d’aide si Supabase rejette l’URL de retour en dev Expo Go. */
export function getOAuthRedirectSetupHint(redirectUri: string): string {
  return (
    `Ajoute dans Supabase → Authentication → URL Configuration → Redirect URLs :\n` +
    `• ${redirectUri}\n` +
    `• feedai://auth/callback\n` +
    `• exp://**  (wildcard Expo Go, pratique en dev)\n\n` +
    `Sur iPhone avec Expo Go, vérifie que le téléphone et le Mac sont sur le même Wi‑Fi, puis relance « npx expo start ».`
  );
}

export async function signOut(): Promise<void> {
  const supabase = getSupabase();
  if (!supabase) return;
  const { error } = await supabase.auth.signOut();
  if (error) throw error;
}
