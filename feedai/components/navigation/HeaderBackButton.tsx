import FontAwesome from '@expo/vector-icons/FontAwesome';
import { useRouter, type Href } from 'expo-router';
import { Pressable, StyleSheet } from 'react-native';

import { theme } from '@/constants/theme';

type Props = {
  fallbackHref?: Href;
};

export function HeaderBackButton({ fallbackHref = '/(tabs)' }: Props) {
  const router = useRouter();

  return (
    <Pressable
      onPress={() => {
        if (router.canGoBack()) {
          router.back();
          return;
        }
        router.replace(fallbackHref);
      }}
      hitSlop={12}
      style={styles.btn}
      accessibilityRole="button"
      accessibilityLabel="Retour">
      <FontAwesome name="chevron-left" size={20} color={theme.accent.primary} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  btn: {
    marginLeft: 4,
    padding: 8,
  },
});
