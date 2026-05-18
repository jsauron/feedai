import type { User } from '@supabase/supabase-js';

import { getOAuthProviderLabel, type OAuthProvider } from '@/lib/auth-oauth';

type Metadata = Record<string, unknown>;

export type ConnectedUserProfile = {
  displayName: string | null;
  email: string | null;
  avatarUrl: string | null;
  initials: string;
  providerLabel: string | null;
};

function asMetadata(value: unknown): Metadata {
  return value && typeof value === 'object' ? (value as Metadata) : {};
}

function stringValue(value: unknown): string | null {
  return typeof value === 'string' && value.trim() ? value.trim() : null;
}

function firstString(...values: unknown[]): string | null {
  for (const value of values) {
    const text = stringValue(value);
    if (text) return text;
  }
  return null;
}

function getIdentityMetadata(user: User): Metadata {
  const identity = user.identities?.find((item) => item.identity_data) ?? user.identities?.[0];
  return asMetadata(identity?.identity_data);
}

function getProviderLabel(user: User): string | null {
  const identityProviders = (user.identities ?? [])
    .map((item) => firstString(item.provider))
    .filter((value): value is string => Boolean(value));
  const preferredIdentityProvider =
    identityProviders.find((provider) => provider !== 'email') ?? identityProviders[0] ?? null;

  const provider = firstString(preferredIdentityProvider, user.app_metadata?.provider);

  if (provider === 'google' || provider === 'apple') {
    return getOAuthProviderLabel(provider as OAuthProvider);
  }
  if (provider === 'email') return 'Email';
  return provider;
}

function initialsFrom(name: string | null, email: string | null): string {
  const source = name || email?.split('@')[0] || 'FeedAI Studio';
  const parts = source
    .replace(/[._-]+/g, ' ')
    .split(/\s+/)
    .filter(Boolean);

  const initials = parts
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('');

  return initials || 'FA';
}

export function getConnectedUserProfile(
  user: User | null | undefined,
  avatarOverrideUri?: string | null,
): ConnectedUserProfile {
  if (!user) {
    return {
      displayName: null,
      email: null,
      avatarUrl: null,
      initials: 'FA',
      providerLabel: null,
    };
  }

  const metadata = asMetadata(user.user_metadata);
  const identityMetadata = getIdentityMetadata(user);
  const email = user.email ?? firstString(metadata.email, identityMetadata.email);
  const displayName = firstString(
    metadata.full_name,
    metadata.name,
    metadata.user_name,
    identityMetadata.full_name,
    identityMetadata.name,
    identityMetadata.user_name,
  );
  const avatarUrl = firstString(
    avatarOverrideUri,
    metadata.feedai_avatar_url,
    metadata.feedai_avatar_uri,
    metadata.avatar_url,
    metadata.picture,
    metadata.photo_url,
    identityMetadata.feedai_avatar_url,
    identityMetadata.feedai_avatar_uri,
    identityMetadata.avatar_url,
    identityMetadata.picture,
    identityMetadata.photo_url,
  );

  return {
    displayName,
    email,
    avatarUrl,
    initials: initialsFrom(displayName, email),
    providerLabel: getProviderLabel(user),
  };
}
