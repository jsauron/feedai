import { Image } from 'expo-image';
import { StyleSheet, Text, View } from 'react-native';

import { theme } from '@/constants/theme';
import { useTranslation } from '@/lib/language';

type Props = {
  size?: 'sm' | 'lg' | 'landing';
  /** Grille éditoriale (icône) ou wordmark luxe */
  variant?: 'grid' | 'wordmark' | 'full';
};

const GRID_MARK = require('../../assets/images/logo-grid.png');
const WORDMARK = require('../../assets/images/logo-wordmark.png');

export function FeedAILogo({ size = 'lg', variant = 'full' }: Props) {
  const { t } = useTranslation();
  const showGrid = variant === 'grid' || variant === 'full';
  const showWordmark = variant === 'wordmark';
  const gridStyle =
    size === 'landing' ? styles.gridMarkLanding : size === 'lg' ? styles.gridMarkLg : styles.gridMarkSm;

  return (
    <View style={styles.wrap}>
      {showGrid ? (
        <Image
          source={GRID_MARK}
          style={[styles.gridMark, gridStyle]}
          contentFit="contain"
          accessibilityLabel="FeedAI Studio"
        />
      ) : null}
      {showWordmark ? (
        <Image
          source={WORDMARK}
          style={[
            styles.wordmarkImage,
            size === 'lg' ? styles.wordmarkImageLg : styles.wordmarkImageSm,
          ]}
          contentFit="contain"
          accessibilityLabel="FeedAI Studio"
        />
      ) : null}
      {(size === 'lg' || size === 'landing') && variant === 'full' ? (
        <Text style={styles.tagline}>{t('welcome_tagline')}</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    gap: 12,
  },
  gridMark: {},
  gridMarkSm: {
    width: 88,
    height: 88,
  },
  gridMarkLg: {
    width: 160,
    height: 160,
  },
  gridMarkLanding: {
    width: 220,
    height: 220,
  },
  wordmarkImage: {},
  wordmarkImageSm: {
    width: 160,
    height: 44,
  },
  wordmarkImageLg: {
    width: 260,
    height: 72,
  },
  tagline: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 14,
    color: theme.text.secondary,
    marginTop: -4,
  },
});
