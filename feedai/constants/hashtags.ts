export type HashtagMode = 'none' | 'discreet' | 'discovery';

export const HASHTAG_MODES: { id: HashtagMode; label: string; hint: string }[] = [
  { id: 'none', label: 'Aucun', hint: 'légende seule' },
  { id: 'discreet', label: 'Discrets', hint: '3–5 tags niche' },
  { id: 'discovery', label: 'Découverte', hint: '8–12 tags' },
];

export const DEFAULT_HASHTAG_MODE: HashtagMode = 'none';
