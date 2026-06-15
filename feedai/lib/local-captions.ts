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
    'L’air était plus doux ici.',
    'Une pause qui tombe bien.',
    'Ce genre de moment simple.',
    'La bonne lumière, au bon endroit.',
    'Un instant sans bruit.',
    'Rien à ajouter.',
    'Petit calme, grand effet.',
  ],
  minimal: [
    'Ici.',
    'Simplement.',
    'Rien de trop.',
    'Le bon détail.',
    'Dans le calme.',
    'Lentement.',
    'Très peu.',
    'Juste ça.',
    'Sans bruit.',
    'Au calme.',
    'Point final.',
    'L’essentiel.',
    'Simple.',
    'Là.',
    'Doux.',
    'Net.',
    'Respirer.',
    'Pause.',
    'En silence.',
    'Tout doux.',
  ],
  poetic: [
    'Une lumière qui reste un peu.',
    'Le silence avait de jolies couleurs.',
    'Quelque chose de doux dans l’air.',
    'Les détails savent parler bas.',
    'Un fragment de journée à garder.',
    'Le jour s’est posé doucement.',
    'Un petit bout de lumière.',
    'La beauté passait sans prévenir.',
    'Comme une parenthèse claire.',
    'Le calme avait son décor.',
  ],
  decale: [
    'Très sérieusement pas si sérieux.',
    'Mood organisé, journée improvisée.',
    'Le chaos, mais bien cadré.',
    'Un petit plan parfaitement non prévu.',
    'Archive officielle du moment.',
    'Preuve que le hasard travaille bien.',
    'Planning flou, lumière précise.',
    'Rien n’était prévu, tant mieux.',
    'Presque sage.',
    'La version présentable du moment.',
  ],
  travel: [
    'Carte postale sans carte.',
    'Quelque part, exactement ici.',
    'Le détour valait la lumière.',
    'Un bout de route à garder.',
    'Mood carnet de route.',
    'Une adresse à retenir.',
    'Le chemin avait raison.',
    'Un coin du monde, bien choisi.',
    'Partir un peu, même en photo.',
    'Jolie preuve du détour.',
  ],
  intimate: [
    'Un moment pour moi.',
    'À garder près de soi.',
    'Doucement, mais sûrement.',
    'Un petit morceau de vrai.',
    'La version calme de la journée.',
    'Je garde ça ici.',
    'Petit souvenir tranquille.',
    'C’était bien, simplement.',
    'Un peu de moi là-dedans.',
    'Pas grand-chose, mais précieux.',
  ],
  quote: [
    'Les petits moments font les grands souvenirs.',
    'Moins de bruit, plus de vrai.',
    'Ce qui compte reste simple.',
    'Le calme est une forme de luxe.',
    'Chaque lumière a son heure.',
    'La beauté aime les détours.',
    'Un détail peut changer l’humeur.',
    'Le vrai n’a pas besoin d’en faire trop.',
    'La simplicité tient longtemps.',
    'Ce qui respire attire.',
    'Le hasard a parfois bon goût.',
    'Tout passe, les images restent.',
  ],
};

const EN_BANK: Record<CaptionCategory, string[]> = {
  ambiance: [
    'The light did enough.',
    'A small moment with room to breathe.',
    'Just the balance it needed.',
    'A little calm in the frame.',
    'The day had this color.',
    'The air felt softer here.',
    'A pause at the right time.',
    'The kind of simple moment that stays.',
    'Good light, good place.',
    'A quiet little frame.',
    'Nothing else needed.',
    'Small calm, strong mood.',
  ],
  minimal: [
    'Here.',
    'Simply.',
    'Nothing extra.',
    'The right detail.',
    'In the quiet.',
    'Slowly.',
    'Very little.',
    'Just this.',
    'No noise.',
    'Quietly.',
    'Full stop.',
    'The essential.',
    'Simple.',
    'There.',
    'Soft.',
    'Clean.',
    'Breathe.',
    'Pause.',
    'In silence.',
    'All soft.',
  ],
  poetic: [
    'A light that stays a little longer.',
    'The silence had beautiful colors.',
    'Something soft in the air.',
    'Details know how to speak quietly.',
    'A small piece of the day to keep.',
    'The day landed softly.',
    'A little piece of light.',
    'Beauty passed by unannounced.',
    'Like a clear parenthesis.',
    'Calm found its setting.',
  ],
  decale: [
    'Very seriously not that serious.',
    'Organized mood, improvised day.',
    'Chaos, but well framed.',
    'A perfectly unplanned little plan.',
    'Official archive of the moment.',
    'Proof that chance has taste.',
    'Loose plans, precise light.',
    'Nothing was planned, luckily.',
    'Almost well behaved.',
    'The presentable version of the moment.',
  ],
  travel: [
    'Postcard without the card.',
    'Somewhere, exactly here.',
    'The detour was worth the light.',
    'A piece of the road to keep.',
    'Travel notebook mood.',
    'An address worth remembering.',
    'The road was right.',
    'A well-chosen corner of the world.',
    'Leaving a little, even in a photo.',
    'Pretty proof of the detour.',
  ],
  intimate: [
    'A moment for myself.',
    'Keeping this one close.',
    'Softly, but surely.',
    'A small piece of real life.',
    'The quiet version of the day.',
    'Keeping this here.',
    'A quiet little memory.',
    'It was good, simply.',
    'A little bit of me in this.',
    'Not much, but precious.',
  ],
  quote: [
    'Small moments make the bigger memories.',
    'Less noise, more truth.',
    'What matters stays simple.',
    'Calm is a kind of luxury.',
    'Every light has its hour.',
    'Beauty likes detours.',
    'One detail can shift the mood.',
    'Real things do not need to try hard.',
    'Simplicity lasts.',
    'What breathes attracts.',
    'Chance has good taste sometimes.',
    'Everything passes, images stay.',
  ],
};

const CATEGORY_CONTEXT: Record<
  string,
  Record<CaptionCategory, { fr: string; en: string }>
> = {
  portrait: {
    ambiance: { fr: 'Portrait en lumière douce.', en: 'Portrait in soft light.' },
    minimal: { fr: 'Portrait calme.', en: 'Quiet portrait.' },
    poetic: { fr: 'Un visage, une lumière, un instant.', en: 'A face, a light, a moment.' },
    decale: { fr: 'Air sérieux, journée pas forcément.', en: 'Serious face, not necessarily a serious day.' },
    travel: { fr: 'Portrait de passage.', en: 'Portrait in passing.' },
    intimate: { fr: 'Un peu de moi, simplement.', en: 'A little bit of me, simply.' },
    quote: { fr: 'Le regard garde ce que les mots oublient.', en: 'The gaze keeps what words forget.' },
  },
  selfie: {
    ambiance: { fr: 'Lumière du moment.', en: 'Light of the moment.' },
    minimal: { fr: 'Moi, là.', en: 'Me, here.' },
    poetic: { fr: 'Un petit reflet de la journée.', en: 'A small reflection of the day.' },
    decale: { fr: 'Selfie validé par la lumière.', en: 'Selfie approved by the light.' },
    travel: { fr: 'Selfie de route.', en: 'On-the-road selfie.' },
    intimate: { fr: 'Juste moi aujourd’hui.', en: 'Just me today.' },
    quote: { fr: 'Être là, c’est déjà quelque chose.', en: 'Being here is already something.' },
  },
  landscape: {
    ambiance: { fr: 'Horizon calme.', en: 'Quiet horizon.' },
    minimal: { fr: 'Grand air.', en: 'Open air.' },
    poetic: { fr: 'Le ciel avait pris son temps.', en: 'The sky took its time.' },
    decale: { fr: 'La vue faisait tout le travail.', en: 'The view did all the work.' },
    travel: { fr: 'Un détour à garder.', en: 'A detour worth keeping.' },
    intimate: { fr: 'Un endroit qui apaise.', en: 'A place that settles the mind.' },
    quote: { fr: 'L’horizon remet les choses à leur place.', en: 'The horizon puts things back in place.' },
  },
  sport: {
    ambiance: { fr: 'Énergie claire.', en: 'Clear energy.' },
    minimal: { fr: 'Encore.', en: 'Again.' },
    poetic: { fr: 'Le mouvement avait sa lumière.', en: 'Movement had its own light.' },
    decale: { fr: 'Motivation presque crédible.', en: 'Almost believable motivation.' },
    travel: { fr: 'Route, souffle, lumière.', en: 'Road, breath, light.' },
    intimate: { fr: 'Pour se sentir vivant.', en: 'To feel alive.' },
    quote: { fr: 'Un pas suffit pour relancer l’élan.', en: 'One step is enough to restart momentum.' },
  },
  detail: {
    ambiance: { fr: 'Le détail qui change tout.', en: 'The detail that changes everything.' },
    minimal: { fr: 'Détail.', en: 'Detail.' },
    poetic: { fr: 'Les petites choses parlent bas.', en: 'Small things speak softly.' },
    decale: { fr: 'Zoom sur l’important inutile.', en: 'Zooming in on the important unnecessary.' },
    travel: { fr: 'Petit souvenir de passage.', en: 'A small souvenir in passing.' },
    intimate: { fr: 'Un détail que je garde.', en: 'A detail I keep.' },
    quote: { fr: 'Le détail révèle souvent l’ensemble.', en: 'The detail often reveals the whole.' },
  },
  animal: {
    ambiance: { fr: 'Le vrai calme du jour.', en: 'The real calm of the day.' },
    minimal: { fr: 'Avec lui.', en: 'With them.' },
    poetic: { fr: 'Un regard sans discours.', en: 'A look without a speech.' },
    decale: { fr: 'Chef de projet détente.', en: 'Head of relaxation.' },
    travel: { fr: 'Compagnon de route.', en: 'Travel companion.' },
    intimate: { fr: 'Petit bonheur familier.', en: 'A familiar little joy.' },
    quote: { fr: 'La douceur se reconnaît vite.', en: 'Softness is easy to recognize.' },
  },
  lifestyle: {
    ambiance: { fr: 'Moment simple, lumière juste.', en: 'Simple moment, right light.' },
    minimal: { fr: 'Moment.', en: 'Moment.' },
    poetic: { fr: 'La journée avait laissé une trace.', en: 'The day left a trace.' },
    decale: { fr: 'Organisation esthétique du hasard.', en: 'Aesthetic organization of chance.' },
    travel: { fr: 'Carnet de route du quotidien.', en: 'Everyday travel notes.' },
    intimate: { fr: 'Un petit morceau de vrai.', en: 'A small piece of real life.' },
    quote: { fr: 'La vie tient souvent dans un détail.', en: 'Life often fits in one detail.' },
  },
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

  const normalizedCategory = CATEGORY_CONTEXT[params.category]
    ? params.category
    : 'lifestyle';
  const contextual =
    params.slotKind === 'carousel'
      ? params.language === 'en'
        ? 'A few frames, one same mood.'
        : 'Quelques images, un même mood.'
      : CATEGORY_CONTEXT[normalizedCategory][params.captionCategory]?.[params.language] ??
        CATEGORY_CONTEXT.lifestyle.ambiance[params.language];

  return [contextual, ...base]
    .filter(Boolean)
    .slice(0, 3)
    .map((caption) => fitTone(caption, params.tone));
}
