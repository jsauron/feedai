/**
 * Presets de retouche — miroir backend/services/style_presets.py
 * Garder les deux fichiers synchronisés si tu modifies un style.
 */
import { resolveStyleId } from '@/constants/style-migration';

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

export const NO_STYLE_ID = 'no_style';

export const VISUAL_STYLES: VisualStyle[] = [
  {
    id: NO_STYLE_ID,
    name: 'Aucun style',
    description: 'Photos originales, sans retouche appliquée',
    artisticDirection:
      'Aucune retouche : conserver les photos originales, organiser le feed uniquement par harmonie et rythme.',
    emoji: '◎',
    colorGrading: {
      brightness: 0,
      contrast: 0,
      saturation: 0,
      warmth: 0,
      highlights: 0,
      shadows: 0,
      grain: 0,
    },
  },
  {
    id: 'natural_editorial',
    name: 'Natural Editorial',
    description: 'Couleurs fidèles, retouche légère',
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
  {
    id: 'soft_luxury',
    name: 'Soft Luxury',
    description: 'Luxe doux — doré, crème, grain fin (ex-Clean Girl)',
    artisticDirection:
      'Luxe doux : tons crème et doré, lumière enveloppante, hautes lumières soyeuses, grain fin type campagne parfum.',
    emoji: '🤍',
    colorGrading: {
      brightness: 0.06,
      contrast: 0.12,
      saturation: -0.18,
      warmth: 0.22,
      highlights: -0.12,
      shadows: 0.06,
      grain: 0.025,
    },
  },
  {
    id: 'summer_europe',
    name: 'Summer Europe',
    description: 'Méditerranéen, chaud, ensoleillé',
    artisticDirection:
      "Méditerranée ensoleillée : bleus chauds, lumière dorée, saturation généreuse, mood vacances Côte d'Azur.",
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
    id: 'cinematic',
    name: 'Cinematic',
    description: 'Teal & orange, ombres cinéma',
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
    id: 'retro_instant',
    name: 'Retro Instant',
    description: 'Polaroid & vintage — grain, fade, vignette',
    artisticDirection:
      'Instantané rétro : Polaroid et argentique chaud, flash doux, grain visible, noirs relevés, mood été 98.',
    emoji: '🎞️',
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
    description: 'Mix N&B portraits · lifestyle couleur beige',
    artisticDirection:
      'Paris éditorial Kinfolk : portraits en noir et blanc, lifestyle et paysages en couleur désaturée beige.',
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
    description: 'Mix éditorial N&B · couleur si la scène le demande',
    artisticDirection:
      'Édito magazine : portraits et détails souvent en noir et blanc, paysages colorés si la lumière est forte.',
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
      vignette: 0.08,
    },
  },
];

export function getStyleById(id: string): VisualStyle | undefined {
  const resolved = resolveStyleId(id);
  return VISUAL_STYLES.find((s) => s.id === resolved);
}
