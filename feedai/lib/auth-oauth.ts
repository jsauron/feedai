import { makeRedirectUri } from 'expo-auth-session';
import * as QueryParams from 'expo-auth-session/build/QueryParams';
import * as AppleAuthentication from 'expo-apple-authentication';
import Constants from 'expo-constants';
import * as Crypto from 'expo-crypto';
import * as Linking from 'expo-linking';
import { Platform } from 'react-native';
import * as WebBrowser from 'expo-web-browser';

import { getSupabase, isSupabaseConfigured } from '@/lib/supabase';

WebBrowser.maybeCompleteAuthSession();

const LOCALHOST_RE = /localhost|127\.0\.0\.1/i;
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
  if (!LOCALHOST_RE.test(redirectUri)) return;

  throw new Error(
    'OAuth pointe encore vers localhost (inaccessible sur iPhone). Arrête Expo, relance avec « npx expo start --tunnel », rescane le QR code, puis réessaie. Ajoute aussi exp://** dans Supabase → Redirect URLs.',
  );
}

export type OAuthProvider = 'google' | 'apple' | 'facebook';

const PROVIDER_LABELS: Record<OAuthProvider, string> = {
  google: 'Google',
  apple: 'Apple',
  facebook: 'Meta (Facebook)',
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
    throw new Error('Callback OAuth invalide: code manquant.');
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

/** Apple natif iOS (pas de Safari) — recommandé sur iPhone / Expo Go. */
async function signInWithAppleNative(): Promise<void> {
  const supabase = getSupabase();
  if (!supabase) {
    throw new Error('Client Supabase indisponible.');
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
    throw new Error('Apple n’a pas renvoyé de jeton d’identité.');
  }

  const { data, error } = await supabase.auth.signInWithIdToken({
    provider: 'apple',
    token: credential.identityToken,
    nonce: rawNonce,
  });
  if (error) throw error;

  if (credential.fullName) {
    const given = credential.fullName.givenName ?? '';
    const family = credential.fullName.familyName ?? '';
    const fullName = [given, family].filter(Boolean).join(' ').trim();
    if (fullName && data.user && !data.user.user_metadata?.full_name) {
      await supabase.auth.updateUser({
        data: {
          full_name: fullName,
          given_name: given || undefined,
          family_name: family || undefined,
        },
      });
    }
  }
}

/** Connexion Apple : natif sur iOS, OAuth web sur Android. */
export async function signInWithApple(): Promise<void> {
  if (!isSupabaseConfigured) {
    throw new Error(
      'Supabase non configuré. Ajoute EXPO_PUBLIC_SUPABASE_URL et EXPO_PUBLIC_SUPABASE_ANON_KEY dans feedai/.env',
    );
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
    throw new Error(
      'Supabase non configuré. Ajoute EXPO_PUBLIC_SUPABASE_URL et EXPO_PUBLIC_SUPABASE_ANON_KEY dans feedai/.env',
    );
  }

  const supabase = getSupabase();
  if (!supabase) {
    throw new Error('Client Supabase indisponible.');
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
    throw new Error(
      'Connexion interrompue. Sur iPhone, utilise la connexion Apple native (mise à jour de l’app) ou ajoute dans Supabase Redirect URLs : ' +
        redirectTo,
    );
  }

  await completeAuthSessionFromUrl(result.url, { allowTokenSession: true });
}

export async function signInWithOAuth(provider: OAuthProvider): Promise<void> {
  if (provider === 'apple') {
    return signInWithApple();
  }
  return signInWithOAuthWeb(provider);
}

/** Message d’aide si Supabase rejette l’URL de retour (souvent Expo Go + localhost). */
export function getOAuthRedirectSetupHint(redirectUri: string): string {
  return (
    `Ajoute dans Supabase → Authentication → URL Configuration → Redirect URLs :\n` +
    `• ${redirectUri}\n` +
    `• feedai://auth/callback\n` +
    `• exp://**  (wildcard Expo Go, pratique en dev)\n\n` +
    `Sur iPhone avec Expo Go, n’utilise pas localhost — même Wi‑Fi que le Mac, relance « npx expo start ».`
  );
}

export async function signOut(): Promise<void> {
  const supabase = getSupabase();
  if (!supabase) return;
  const { error } = await supabase.auth.signOut();
  if (error) throw error;
}
