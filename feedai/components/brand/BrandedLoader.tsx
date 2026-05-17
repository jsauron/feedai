import { StyleSheet, Text, View, type ViewStyle } from 'react-native';

import { theme } from '@/constants/theme';

import { FeedAILogo } from './FeedAILogo';

type Props = {
  message?: string;
  subMessage?: string;
  fullScreen?: boolean;
  style?: ViewStyle;
  /** Splash racine : polices système uniquement (avant useFonts). */
  useSystemFonts?: boolean;
};

function LoadingDots() {
  return (
    <View style={styles.dots} accessibilityLabel="Chargement">
      {[0, 1, 2].map((i) => (
        <View
          key={i}
          style={[styles.dot, i === 1 && styles.dotMiddle]}
        />
      ))}
    </View>
  );
}

function AmbientGlow() {
  return <View pointerEvents="none" style={styles.glow} />;
}

export function BrandedLoader({
  message = 'Chargement…',
  subMessage,
  fullScreen = true,
  style,
  useSystemFonts = false,
}: Props) {
  return (
    <View style={[fullScreen ? styles.screen : styles.inline, style]}>
      <AmbientGlow />
      <View style={styles.logoCluster}>
        <View style={styles.ringWrap}>
          <View style={styles.ring} />
        </View>
        <View>
          <FeedAILogo variant="grid" size={useSystemFonts ? 'landing' : 'lg'} />
        </View>
      </View>

      <LoadingDots />

      {message ? <Text style={styles.message}>{message}</Text> : null}
      {subMessage ? <Text style={styles.subMessage}>{subMessage}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: theme.bg.primary,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 20,
    overflow: 'hidden',
  },
  inline: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
    paddingVertical: 32,
    overflow: 'hidden',
  },
  glow: {
    position: 'absolute',
    width: 280,
    height: 280,
    borderRadius: 140,
    backgroundColor: theme.accent.primary,
    opacity: 0.12,
  },
  logoCluster: {
    width: 240,
    minHeight: 240,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ringWrap: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ring: {
    width: 96,
    height: 96,
    borderRadius: 48,
    borderWidth: 2,
    borderColor: 'transparent',
    borderTopColor: theme.accent.primary,
    borderRightColor: 'rgba(201, 169, 110, 0.35)',
  },
  dots: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 4,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: theme.accent.primary,
    opacity: 0.42,
  },
  dotMiddle: {
    opacity: 1,
  },
  message: {
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 15,
    color: theme.text.primary,
  },
  subMessage: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 13,
    color: theme.text.muted,
    marginTop: -10,
  },
});
