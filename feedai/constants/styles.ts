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
};

export type VisualStyle = {
  id: string;
  name: string;
  description: string;
  emoji: string;
  colorGrading: ColorGrading;
};

export const VISUAL_STYLES: VisualStyle[] = [
  {
    id: 'soft_luxury',
    name: 'Soft Luxury',
    description: 'Tons crème, lumière dorée, élégance douce',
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
    id: 'minimal_parisian',
    name: 'Minimal Parisian',
    description: 'Noir et blanc doux, sobre, raffiné',
    emoji: '🗼',
    colorGrading: {
      brightness: 0.05,
      contrast: 0.15,
      saturation: -0.9,
      warmth: 0,
      highlights: -0.05,
      shadows: 0.05,
      grain: 0.02,
    },
  },
  {
    id: 'moody',
    name: 'Moody',
    description: 'Sombres, ombres profondes, dramatique',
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
