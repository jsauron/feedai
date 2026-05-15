/**
 * Presets de retouche — miroir backend/services/style_presets.py
 * Garder les deux fichiers synchronisés si tu modifies un style.
 */
export type ColorGrading = {
  brightness: number;
  contrast: number;
  saturation: number;
  warmth: number;
  highlights: number;
  shadows: number;
  grain: number;
  tealOrange?: boolean;
  fade?: number;
  /** Pipeline N&B éditorial (luminance + courbe S) */
  monochrome?: boolean;
  vignette?: number;
};

export type VisualStyle = {
  id: string;
  name: string;
  description: string;
  /** Brief DA automatique (retouche, scoring, légendes) */
  artisticDirection: string;
  emoji: string;
  colorGrading: ColorGrading;
};

export const VISUAL_STYLES: VisualStyle[] = [
  {
    id: 'soft_luxury',
    name: 'Soft Luxury',
    description: 'Tons crème, lumière dorée, élégance douce',
    artisticDirection:
      'Luxe doux : tons crème et doré, lumière enveloppante, peau lumineuse, grain très fin type campagne parfum.',
    emoji: '🤍',
    colorGrading: {
      brightness: 0.05,
      contrast: 0.1,
      saturation: -0.15,
      warmth: 0.2,
      highlights: -0.1,
      shadows: 0.05,
      grain: 0.02,
    },
  },
  {
    id: 'clean_girl',
    name: 'Clean Girl',
    description: 'Minimal, naturel, peau lumineuse',
    artisticDirection:
      'Clean girl : peau fraîche, lumière naturelle flatteuse, palette neutre aérée, zéro artifice.',
    emoji: '🫧',
    colorGrading: {
      brightness: 0.1,
      contrast: 0.05,
      saturation: -0.1,
      warmth: 0.1,
      highlights: -0.05,
      shadows: 0,
      grain: 0,
    },
  },
  {
    id: 'sport_minimal',
    name: 'Sport Minimal',
    description: 'Contraste élevé, couleurs vives, énergie',
    artisticDirection:
      'Sport dynamique : contraste punchy, couleurs fidèles et saturées, énergie magazine fitness.',
    emoji: '⚡️',
    colorGrading: {
      brightness: 0,
      contrast: 0.25,
      saturation: 0.15,
      warmth: -0.05,
      highlights: -0.15,
      shadows: -0.1,
      grain: 0.01,
    },
  },
  {
    id: 'summer_europe',
    name: 'Summer Europe',
    description: 'Méditerranéen, chaud, ensoleillé',
    artisticDirection:
      "Méditerranée ensoleillée : bleus chauds, peau dorée, saturation généreuse, mood vacances Côte d'Azur.",
    emoji: '🌊',
    colorGrading: {
      brightness: 0.08,
      contrast: 0.05,
      saturation: 0.2,
      warmth: 0.25,
      highlights: -0.05,
      shadows: 0.1,
      grain: 0.01,
    },
  },
  {
    id: 'cinematic',
    name: 'Cinematic',
    description: 'Letterbox, teal & orange, cinéma',
    artisticDirection:
      'Cinéma contemporain : teal et orange, ombres profondes, rolloff des hautes lumières, grain 35 mm discret.',
    emoji: '🎬',
    colorGrading: {
      brightness: -0.05,
      contrast: 0.2,
      saturation: -0.05,
      warmth: 0.1,
      highlights: -0.2,
      shadows: -0.15,
      grain: 0.03,
      tealOrange: true,
    },
  },
  {
    id: 'warm_vintage',
    name: 'Warm Vintage',
    description: 'Film granuleux, teintes fades, nostalgie',
    artisticDirection:
      'Vintage chaleureux : fade doux, grain argentique léger, nostalgie album années 70.',
    emoji: '🎞️',
    colorGrading: {
      brightness: 0,
      contrast: -0.1,
      saturation: -0.2,
      warmth: 0.3,
      highlights: -0.1,
      shadows: 0.15,
      grain: 0.06,
      fade: 0.1,
    },
  },
  {
    id: 'retro_instant',
    name: 'Retro Instant',
    description: 'Polaroid & jetable — flash doux, grain, couleurs délavées',
    artisticDirection:
      'Instantané rétro : Polaroid et appareil jetable, flash frontal doux, teintes légèrement jaunes-vertes, grain visible, noirs relevés, coins adoucis, mood Y2K et été 98.',
    emoji: '📷',
    colorGrading: {
      brightness: 0.08,
      contrast: -0.04,
      saturation: 0.06,
      warmth: 0.24,
      highlights: -0.16,
      shadows: 0.2,
      grain: 0.09,
      fade: 0.17,
      vignette: 0.12,
    },
  },
  {
    id: 'minimal_parisian',
    name: 'Minimal Parisian',
    description: 'Mix N&B & couleur — beige parisien, N&B sur portraits',
    artisticDirection:
      'Paris éditorial : mix N&B sur portraits, beige et gris sur lifestyle, respiration Kinfolk.',
    emoji: '🗼',
    colorGrading: {
      brightness: 0.03,
      contrast: 0.2,
      saturation: -0.28,
      warmth: 0,
      highlights: -0.06,
      shadows: 0.1,
      grain: 0.03,
      monochrome: false,
      vignette: 0.1,
    },
  },
  {
    id: 'editorial_bw',
    name: 'Editorial B&W',
    description: 'Mix éditorial : N&B sur portraits & détails, couleur si la scène le demande',
    artisticDirection:
      'Mix N&B éditorial : portraits et détails en noir et blanc, paysages colorés si la lumière est forte.',
    emoji: '◐',
    colorGrading: {
      brightness: 0.02,
      contrast: 0.24,
      saturation: -0.12,
      warmth: 0,
      highlights: -0.1,
      shadows: 0.12,
      grain: 0.04,
      monochrome: false,
      vignette: 0.14,
    },
  },
  {
    id: 'fashion_editorial',
    name: 'Fashion Editorial',
    description: 'Mode & design : désat partielle, lumière studio',
    artisticDirection:
      'Mode magazine : désaturation contrôlée, lumière studio, look Vogue et campagne luxe.',
    emoji: '✦',
    colorGrading: {
      brightness: 0.04,
      contrast: 0.18,
      saturation: -0.25,
      warmth: 0.05,
      highlights: -0.12,
      shadows: 0.06,
      grain: 0.02,
      vignette: 0.06,
    },
  },
  {
    id: 'moody',
    name: 'Moody',
    description: 'Sombres, ombres profondes, dramatique',
    artisticDirection:
      'Atmosphère sombre : contrastes dramatiques, ombres marquées, palette froide et introspective.',
    emoji: '🌑',
    colorGrading: {
      brightness: -0.15,
      contrast: 0.3,
      saturation: -0.1,
      warmth: -0.1,
      highlights: -0.25,
      shadows: -0.2,
      grain: 0.04,
    },
  },
  {
    id: 'natural_editorial',
    name: 'Natural Editorial',
    description: 'Editorial magazine, couleurs vraies',
    artisticDirection:
      'Édito naturel : couleurs vraies, lumière magazine sans filtre lourd, authenticité premium.',
    emoji: '📷',
    colorGrading: {
      brightness: 0.02,
      contrast: 0.1,
      saturation: 0.05,
      warmth: 0.05,
      highlights: -0.08,
      shadows: 0.03,
      grain: 0.01,
    },
  },
];

export function getStyleById(id: string): VisualStyle | undefined {
  return VISUAL_STYLES.find((s) => s.id === id);
}
