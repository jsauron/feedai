import type { CaptionCategory, CaptionTone } from '@/constants/captions';
import type { AppLanguage } from '@/lib/language';

type LocalCaptionParams = {
  language: AppLanguage;
  styleId: string;
  category: string;
  scoreReason?: string;
  tone: CaptionTone;
  captionCategory: CaptionCategory;
  slotIndex?: number;
  slotKind?: 'single' | 'carousel';
};

const FR_BANK: Record<CaptionCategory, string[]> = {
  ambiance: [
    'La lumière suffit parfois.',
    'Petit moment, grande respiration.',
    'Juste l’équilibre qu’il fallait.',
    'Un peu de calme dans le cadre.',
    'La journée avait cette couleur.',
  ],
  minimal: [
    'Ici.',
    'Simplement.',
    'Rien de trop.',
    'Le bon détail.',
    'Dans le calme.',
  ],
  poetic: [
    'Une lumière qui reste un peu.',
    'Le silence avait de jolies couleurs.',
    'Quelque chose de doux dans l’air.',
    'Les détails savent parler bas.',
    'Un fragment de journée à garder.',
  ],
  decale: [
    'Très sérieusement pas si sérieux.',
    'Mood organisé, journée improvisée.',
    'Le chaos, mais bien cadré.',
    'Un petit plan parfaitement non prévu.',
    'Archive officielle du moment.',
  ],
  travel: [
    'Carte postale sans carte.',
    'Quelque part, exactement ici.',
    'Le détour valait la lumière.',
    'Un bout de route à garder.',
    'Mood carnet de route.',
  ],
  intimate: [
    'Un moment pour moi.',
    'À garder près de soi.',
    'Doucement, mais sûrement.',
    'Un petit morceau de vrai.',
    'La version calme de la journée.',
  ],
};

const EN_BANK: Record<CaptionCategory, string[]> = {
  ambiance: [
    'The light did enough.',
    'A small moment with room to breathe.',
    'Just the balance it needed.',
    'A little calm in the frame.',
    'The day had this color.',
  ],
  minimal: [
    'Here.',
    'Simply.',
    'Nothing extra.',
    'The right detail.',
    'In the quiet.',
  ],
  poetic: [
    'A light that stays a little longer.',
    'The silence had beautiful colors.',
    'Something soft in the air.',
    'Details know how to speak quietly.',
    'A small piece of the day to keep.',
  ],
  decale: [
    'Very seriously not that serious.',
    'Organized mood, improvised day.',
    'Chaos, but well framed.',
    'A perfectly unplanned little plan.',
    'Official archive of the moment.',
  ],
  travel: [
    'Postcard without the card.',
    'Somewhere, exactly here.',
    'The detour was worth the light.',
    'A piece of the road to keep.',
    'Travel notebook mood.',
  ],
  intimate: [
    'A moment for myself.',
    'Keeping this one close.',
    'Softly, but surely.',
    'A small piece of real life.',
    'The quiet version of the day.',
  ],
};

const CATEGORY_HINTS: Record<string, { fr: string; en: string }> = {
  portrait: { fr: 'portrait', en: 'portrait' },
  selfie: { fr: 'portrait', en: 'portrait' },
  landscape: { fr: 'paysage', en: 'landscape' },
  sport: { fr: 'énergie', en: 'energy' },
  detail: { fr: 'détail', en: 'detail' },
  animal: { fr: 'compagnon', en: 'companion' },
  lifestyle: { fr: 'moment', en: 'moment' },
};

function hashString(value: string): number {
  let hash = 0;
  for (let i = 0; i < value.length; i += 1) {
    hash = (hash * 31 + value.charCodeAt(i)) | 0;
  }
  return Math.abs(hash);
}

function pickMany(bank: string[], seed: string, count: number): string[] {
  const offset = hashString(seed) % bank.length;
  const out: string[] = [];
  for (let i = 0; i < bank.length && out.length < count; i += 1) {
    out.push(bank[(offset + i) % bank.length]);
  }
  return out;
}

function fitTone(text: string, tone: CaptionTone): string {
  if (tone === 'story') return text;
  const limit = tone === 'short' ? 60 : 110;
  if (text.length <= limit) return text;
  return `${text.slice(0, Math.max(0, limit - 1)).trim()}…`;
}

export function generateLocalCaptions(params: LocalCaptionParams): string[] {
  const bank = params.language === 'en' ? EN_BANK : FR_BANK;
  const categoryHint =
    CATEGORY_HINTS[params.category]?.[params.language] ??
    CATEGORY_HINTS.lifestyle[params.language];
  const base = pickMany(
    bank[params.captionCategory] ?? bank.ambiance,
    [
      params.language,
      params.styleId,
      params.category,
      params.scoreReason ?? '',
      params.tone,
      params.captionCategory,
      params.slotIndex ?? 0,
      params.slotKind ?? 'single',
    ].join('|'),
    3,
  );

  const contextual =
    params.language === 'en'
      ? params.slotKind === 'carousel'
        ? `A few ${categoryHint} notes from the same mood.`
        : `A ${categoryHint} moment, kept simple.`
      : params.slotKind === 'carousel'
        ? `Quelques notes ${categoryHint} dans le même mood.`
        : `Un moment ${categoryHint}, tout simplement.`;

  return [contextual, ...base]
    .filter(Boolean)
    .slice(0, 3)
    .map((caption) => fitTone(caption, params.tone));
}
