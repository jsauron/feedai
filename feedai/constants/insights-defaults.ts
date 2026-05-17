import type { InsightsAudienceCountryCode } from '@/constants/insights-audience';
import type { DayOfWeek, InsightsHours } from '@/constants/insights-hours';
import { convertInsightsHoursToDeviceTimezone } from '@/lib/insights-timezone';

/**
 * Créneaux types « meilleure audience » par pays (Instagram lifestyle / créateurs).
 * Exprimés dans le fuseau du pays audience — convertis automatiquement vers le téléphone.
 */
export const DEFAULT_INSIGHTS_BY_COUNTRY: Record<InsightsAudienceCountryCode, InsightsHours> = {
  FR: {
    1: { hour: 18, minute: 0 },
    2: { hour: 18, minute: 30 },
    3: { hour: 12, minute: 30 },
    4: { hour: 18, minute: 0 },
    5: { hour: 17, minute: 0 },
    6: { hour: 10, minute: 30 },
    0: { hour: 11, minute: 0 },
  },
  BE: {
    1: { hour: 18, minute: 0 },
    2: { hour: 18, minute: 0 },
    3: { hour: 12, minute: 0 },
    4: { hour: 18, minute: 30 },
    5: { hour: 17, minute: 0 },
    6: { hour: 10, minute: 30 },
    0: { hour: 11, minute: 0 },
  },
  CH: {
    1: { hour: 12, minute: 0 },
    2: { hour: 18, minute: 0 },
    3: { hour: 12, minute: 0 },
    4: { hour: 18, minute: 0 },
    5: { hour: 17, minute: 0 },
    6: { hour: 10, minute: 0 },
    0: { hour: 11, minute: 0 },
  },
  CA: {
    1: { hour: 12, minute: 0 },
    2: { hour: 17, minute: 0 },
    3: { hour: 12, minute: 0 },
    4: { hour: 17, minute: 30 },
    5: { hour: 16, minute: 0 },
    6: { hour: 11, minute: 0 },
    0: { hour: 11, minute: 30 },
  },
  US: {
    1: { hour: 11, minute: 0 },
    2: { hour: 17, minute: 0 },
    3: { hour: 11, minute: 30 },
    4: { hour: 17, minute: 0 },
    5: { hour: 16, minute: 0 },
    6: { hour: 10, minute: 0 },
    0: { hour: 10, minute: 30 },
  },
  GB: {
    1: { hour: 12, minute: 0 },
    2: { hour: 18, minute: 0 },
    3: { hour: 12, minute: 0 },
    4: { hour: 18, minute: 0 },
    5: { hour: 17, minute: 0 },
    6: { hour: 10, minute: 30 },
    0: { hour: 11, minute: 0 },
  },
  DE: {
    1: { hour: 18, minute: 0 },
    2: { hour: 18, minute: 0 },
    3: { hour: 12, minute: 0 },
    4: { hour: 18, minute: 30 },
    5: { hour: 17, minute: 0 },
    6: { hour: 10, minute: 30 },
    0: { hour: 11, minute: 0 },
  },
  ES: {
    1: { hour: 14, minute: 0 },
    2: { hour: 20, minute: 0 },
    3: { hour: 14, minute: 0 },
    4: { hour: 20, minute: 0 },
    5: { hour: 19, minute: 0 },
    6: { hour: 11, minute: 0 },
    0: { hour: 12, minute: 0 },
  },
  IT: {
    1: { hour: 13, minute: 0 },
    2: { hour: 19, minute: 30 },
    3: { hour: 13, minute: 0 },
    4: { hour: 19, minute: 30 },
    5: { hour: 18, minute: 30 },
    6: { hour: 11, minute: 0 },
    0: { hour: 12, minute: 0 },
  },
  MA: {
    1: { hour: 20, minute: 0 },
    2: { hour: 20, minute: 30 },
    3: { hour: 13, minute: 0 },
    4: { hour: 20, minute: 0 },
    5: { hour: 19, minute: 0 },
    6: { hour: 11, minute: 0 },
    0: { hour: 12, minute: 0 },
  },
  OTHER: {
    1: { hour: 12, minute: 0 },
    2: { hour: 18, minute: 0 },
    3: { hour: 12, minute: 0 },
    4: { hour: 18, minute: 0 },
    5: { hour: 17, minute: 0 },
    6: { hour: 10, minute: 30 },
    0: { hour: 11, minute: 0 },
  },
};

/** Heures affichées dans l’éditeur (fuseau audience Insights, sans conversion téléphone). */
export function getEditorInsightsHours(
  userHours: InsightsHours,
  country: InsightsAudienceCountryCode,
): InsightsHours {
  const base = { ...(DEFAULT_INSIGHTS_BY_COUNTRY[country] ?? DEFAULT_INSIGHTS_BY_COUNTRY.FR) };
  (Object.entries(userHours) as [string, InsightsHours[DayOfWeek]][]).forEach(([dow, slot]) => {
    if (slot) base[Number(dow) as DayOfWeek] = slot;
  });
  return base;
}

export function hasCustomInsightsOverrides(userHours: InsightsHours): boolean {
  return Object.keys(userHours).length > 0;
}

/**
 * Fusionne défauts + saisie (fuseau audience), puis convertit vers le fuseau du téléphone
 * pour la planification des publications.
 */
export function getEffectiveInsightsHours(
  userHours: InsightsHours,
  country: InsightsAudienceCountryCode,
): InsightsHours {
  return convertInsightsHoursToDeviceTimezone(
    getEditorInsightsHours(userHours, country),
    country,
  );
}
