/** Jour 0 = dimanche … 6 = samedi (convention JS Date.getDay()). */
export type DayOfWeek = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export type InsightsTimeSlot = {
  hour: number;
  minute: number;
};

/**
 * Heures « meilleure audience » importées manuellement depuis Instagram Insights
 * (par jour de semaine, fuseau du téléphone). Voir `insightsAudienceCountry` pour le pays filtré.
 */
export type InsightsHours = Partial<Record<DayOfWeek, InsightsTimeSlot>>;

export const DAY_LABELS: { dow: DayOfWeek; short: string; long: string }[] = [
  { dow: 0, short: 'Dim', long: 'Dimanche' },
  { dow: 1, short: 'Lun', long: 'Lundi' },
  { dow: 2, short: 'Mar', long: 'Mardi' },
  { dow: 3, short: 'Mer', long: 'Mercredi' },
  { dow: 4, short: 'Jeu', long: 'Jeudi' },
  { dow: 5, short: 'Ven', long: 'Vendredi' },
  { dow: 6, short: 'Sam', long: 'Samedi' },
];

export const EMPTY_INSIGHTS_HOURS: InsightsHours = {};
