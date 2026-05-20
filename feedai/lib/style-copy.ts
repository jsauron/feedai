import type { VisualStyle } from '@/constants/styles';
import type { AppLanguage } from '@/lib/language';

type StyleCopy = {
  name: string;
  description: string;
  signals: string[];
};

const STYLE_COPY: Record<AppLanguage, Record<string, StyleCopy>> = {
  fr: {
    no_style: {
      name: 'Aucun style',
      description: 'Photos originales, sans retouche appliquée',
      signals: ['Original', 'Rapide', 'Sans filtre'],
    },
    natural_editorial: {
      name: 'Natural Editorial',
      description: 'Couleurs fidèles, retouche légère',
      signals: ['Fidèle', 'Léger', 'Magazine'],
    },
    soft_luxury: {
      name: 'Soft Luxury',
      description: 'Luxe doux — doré, crème, grain fin',
      signals: ['Crème', 'Doux', 'Grain fin'],
    },
    summer_europe: {
      name: 'Summer Europe',
      description: 'Méditerranéen, chaud, ensoleillé',
      signals: ['Chaud', 'Solaire', 'Vif'],
    },
    sport_minimal: {
      name: 'Sport Minimal',
      description: 'Contraste élevé, couleurs vives, énergie',
      signals: ['Net', 'Contrasté', 'Énergie'],
    },
    cinematic: {
      name: 'Cinematic',
      description: 'Teal & orange, ombres cinéma',
      signals: ['Teal', 'Ombres', 'Cinéma'],
    },
    retro_instant: {
      name: 'Retro Instant',
      description: 'Polaroid & vintage — grain, fade, vignette',
      signals: ['Chaud', 'Fade', 'Grain'],
    },
    minimal_parisian: {
      name: 'Minimal Parisian',
      description: 'Mix N&B portraits · lifestyle couleur beige',
      signals: ['Beige', 'Mix N&B rare', 'Minimal'],
    },
    editorial_bw: {
      name: 'Editorial B&W',
      description: 'Mix éditorial N&B · couleur si la scène le demande',
      signals: ['Édito', 'Mix N&B rare', 'Contraste'],
    },
    moody: {
      name: 'Moody',
      description: 'Sombres, ombres profondes, dramatique',
      signals: ['Sombre', 'Froid', 'Dramatique'],
    },
  },
  en: {
    no_style: {
      name: 'No style',
      description: 'Original photos, no retouch applied',
      signals: ['Original', 'Fast', 'No filter'],
    },
    natural_editorial: {
      name: 'Natural Editorial',
      description: 'True colors, light retouching',
      signals: ['Faithful', 'Light', 'Magazine'],
    },
    soft_luxury: {
      name: 'Soft Luxury',
      description: 'Soft luxury — gold, cream, fine grain',
      signals: ['Cream', 'Soft', 'Fine grain'],
    },
    summer_europe: {
      name: 'Summer Europe',
      description: 'Mediterranean, warm, sunlit',
      signals: ['Warm', 'Sunny', 'Vivid'],
    },
    sport_minimal: {
      name: 'Sport Minimal',
      description: 'High contrast, vivid colors, energy',
      signals: ['Sharp', 'Contrasted', 'Energy'],
    },
    cinematic: {
      name: 'Cinematic',
      description: 'Teal & orange, cinematic shadows',
      signals: ['Teal', 'Shadows', 'Cinema'],
    },
    retro_instant: {
      name: 'Retro Instant',
      description: 'Polaroid & vintage — grain, fade, vignette',
      signals: ['Warm', 'Fade', 'Grain'],
    },
    minimal_parisian: {
      name: 'Minimal Parisian',
      description: 'B&W portraits · beige lifestyle color',
      signals: ['Beige', 'Rare B&W mix', 'Minimal'],
    },
    editorial_bw: {
      name: 'Editorial B&W',
      description: 'Editorial B&W mix · color when the scene needs it',
      signals: ['Editorial', 'Rare B&W mix', 'Contrast'],
    },
    moody: {
      name: 'Moody',
      description: 'Dark tones, deep shadows, dramatic',
      signals: ['Dark', 'Cool', 'Dramatic'],
    },
  },
};

export function getLocalizedStyleCopy(style: VisualStyle, language: AppLanguage): StyleCopy {
  return STYLE_COPY[language][style.id] ?? {
    name: style.name,
    description: style.description,
    signals: [],
  };
}
