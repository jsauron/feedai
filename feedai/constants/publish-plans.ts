export type CadencePlanId = 'editorial_slow' | 'balanced' | 'launch';

export type CadencePlanMeta = {
  id: CadencePlanId;
  label: string;
  tagline: string;
  postsPerWeek: string;
  minGapLabel: string;
  /** Durée estimée pour N publications (affichage). */
  estimateWeeks: (publicationCount: number) => number;
};

export const CADENCE_PLANS: CadencePlanMeta[] = [
  {
    id: 'editorial_slow',
    label: 'Éditorial lent',
    tagline: 'Rythme premium — ne pas saturer le fil',
    postsPerWeek: '2–3 / semaine',
    minGapLabel: '72 h minimum entre posts',
    estimateWeeks: (n) => Math.max(2, Math.ceil(n / 2.5)),
  },
  {
    id: 'balanced',
    label: 'Équilibré',
    tagline: 'Régularité sans spam — recommandé',
    postsPerWeek: '3–4 / semaine',
    minGapLabel: '48 h minimum entre posts',
    estimateWeeks: (n) => Math.max(2, Math.ceil(n / 3.5)),
  },
  {
    id: 'launch',
    label: 'Lancement',
    tagline: 'Plus dense — fonctionne même avec peu de photos',
    postsPerWeek: 'Jusqu’à 5 / semaine',
    minGapLabel: '24 h minimum · jamais 2 le même jour',
    estimateWeeks: (n) => Math.max(1.5, Math.ceil(n / 5)),
  },
];

export const DEFAULT_CADENCE_PLAN: CadencePlanId = 'balanced';

/** Rappel le jour J, 1 h avant l’heure de publication prévue. */
export const REMINDER_HOURS_BEFORE_PUBLICATION = 1;
