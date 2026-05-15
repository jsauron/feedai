import { useSafeAreaInsets } from 'react-native-safe-area-context';

/** Espace minimal sous la barre de statut / encoche (pt). */
export const SCREEN_TOP_GAP = 4;

/** Padding haut pour écrans sans header natif (status bar + petit gap). */
export function useScreenTopPadding(): number {
  const insets = useSafeAreaInsets();
  return insets.top + SCREEN_TOP_GAP;
}
