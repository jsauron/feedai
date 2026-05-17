import { API_BASE } from '@/lib/api';

export type FeedAIFeatureFlags = {
  aiEnabled: boolean;
  notificationsEnabled: boolean;
  uploadsEnabled: boolean;
  publishingEnabled: boolean;
  betaFeaturesEnabled: boolean;
};

const DEFAULT_FLAGS: FeedAIFeatureFlags = {
  aiEnabled: true,
  notificationsEnabled: true,
  uploadsEnabled: true,
  publishingEnabled: true,
  betaFeaturesEnabled: false,
};

let cache: { at: number; value: FeedAIFeatureFlags } | null = null;
const TTL_MS = 5 * 60 * 1000;

export async function getFeatureFlags(): Promise<FeedAIFeatureFlags> {
  const now = Date.now();
  if (cache && now - cache.at < TTL_MS) {
    return cache.value;
  }

  try {
    const res = await fetch(`${API_BASE}/api/feature-flags`, { method: 'GET' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const raw = (await res.json()) as Record<string, unknown>;
    const parsed: FeedAIFeatureFlags = {
      aiEnabled: raw.ai_enabled !== false,
      notificationsEnabled: raw.notifications_enabled !== false,
      uploadsEnabled: raw.uploads_enabled !== false,
      publishingEnabled: raw.publishing_enabled !== false,
      betaFeaturesEnabled: raw.beta_features_enabled === true,
    };
    cache = { at: now, value: parsed };
    return parsed;
  } catch {
    cache = { at: now, value: DEFAULT_FLAGS };
    return DEFAULT_FLAGS;
  }
}
