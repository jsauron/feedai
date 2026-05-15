export type CaptionTone = 'short' | 'mood' | 'story';

export const CAPTION_TONES: { id: CaptionTone; label: string; hint: string }[] = [
  { id: 'short', label: 'Courte', hint: '≤60 car., punchy' },
  { id: 'mood', label: 'Mood', hint: 'ambiance, ≤110 car.' },
  { id: 'story', label: 'Story', hint: '2 phrases légères' },
];

export const DEFAULT_CAPTION_TONE: CaptionTone = 'mood';
