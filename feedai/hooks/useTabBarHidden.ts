import { useNavigation } from '@react-navigation/native';
import { useFocusEffect } from 'expo-router';
import { useCallback } from 'react';

import { theme } from '@/constants/theme';

const VISIBLE_TAB_BAR = {
  display: 'flex' as const,
  backgroundColor: theme.bg.secondary,
  borderTopColor: theme.border,
};

const HIDDEN_TAB_BAR = {
  display: 'none' as const,
};

/** Masque la barre d’onglets sur l’écran courant (ex. analyse plein écran). */
export function useTabBarHidden(hidden: boolean) {
  const navigation = useNavigation();

  useFocusEffect(
    useCallback(() => {
      const tabNav = navigation.getParent();
      if (!tabNav) return;

      tabNav.setOptions({
        tabBarStyle: hidden ? HIDDEN_TAB_BAR : VISIBLE_TAB_BAR,
      });

      return () => {
        tabNav.setOptions({ tabBarStyle: VISIBLE_TAB_BAR });
      };
    }, [hidden, navigation]),
  );
}
