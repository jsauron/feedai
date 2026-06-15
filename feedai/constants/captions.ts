/** Format — longueur / structure */
export type CaptionTone = 'short' | 'mood' | 'story';

export const CAPTION_TONES: { id: CaptionTone; label: string; hint: string }[] = [
  { id: 'short', label: 'Courte', hint: '≤60 car.' },
  { id: 'mood', label: 'Mood', hint: '≤110 car.' },
  { id: 'story', label: 'Story', hint: '≤140 car.' },
];

export const DEFAULT_CAPTION_TONE: CaptionTone = 'mood';

/** Voix éditoriale — intention de la légende */
export type CaptionCategory =
  | 'minimal'
  | 'ambiance'
  | 'poetic'
  | 'decale'
  | 'travel'
  | 'intimate'
  | 'quote';

export const CAPTION_CATEGORIES: { id: CaptionCategory; label: string; hint: string }[] = [
  { id: 'ambiance', label: 'Ambiance', hint: 'moment, lumière' },
  { id: 'minimal', label: 'Minimal', hint: 'peu de mots' },
  { id: 'poetic', label: 'Poétique', hint: 'évocateur' },
  { id: 'decale', label: 'Décalé', hint: 'esprit fin' },
  { id: 'travel', label: 'Voyage', hint: 'carnet de route' },
  { id: 'intimate', label: 'Intime', hint: 'diary, proche' },
  { id: 'quote', label: 'Citation', hint: 'référence courte' },
];

export const DEFAULT_CAPTION_CATEGORY: CaptionCategory = 'ambiance';
