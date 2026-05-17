/** Pays / zone audience tel qu’affiché dans Instagram Insights → Audience. */
export const INSIGHTS_AUDIENCE_COUNTRIES = [
  { code: 'FR', label: 'France' },
  { code: 'BE', label: 'Belgique' },
  { code: 'CH', label: 'Suisse' },
  { code: 'CA', label: 'Canada' },
  { code: 'US', label: 'États-Unis' },
  { code: 'GB', label: 'Royaume-Uni' },
  { code: 'DE', label: 'Allemagne' },
  { code: 'ES', label: 'Espagne' },
  { code: 'IT', label: 'Italie' },
  { code: 'MA', label: 'Maroc' },
  { code: 'OTHER', label: 'Autre' },
] as const;

export type InsightsAudienceCountryCode =
  (typeof INSIGHTS_AUDIENCE_COUNTRIES)[number]['code'];

export const DEFAULT_INSIGHTS_AUDIENCE: InsightsAudienceCountryCode = 'FR';

export function getInsightsAudienceLabel(code: InsightsAudienceCountryCode | string): string {
  return (
    INSIGHTS_AUDIENCE_COUNTRIES.find((c) => c.code === code)?.label ?? 'ton audience'
  );
}

export {
  getAudienceTimezone,
  getDeviceTimezone,
  getTimezoneShortLabel,
} from '@/lib/insights-timezone';

/** Fuseau IANA du téléphone (alias historique). */
export { getDeviceTimezone as getDeviceTimezoneLabel } from '@/lib/insights-timezone';
