import { getStyleById, VISUAL_STYLES } from '@/constants/styles';

/** Brief DA intégré au preset — pas de saisie utilisateur. */
export function getArtisticDirectionForStyle(styleId: string): string {
  const style = getStyleById(styleId);
  if (style?.artisticDirection) {
    return style.artisticDirection;
  }
  return VISUAL_STYLES[0]?.artisticDirection ?? '';
}
