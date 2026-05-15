import { MotiView } from 'moti';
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
        <MotiView
          key={i}
          from={{ opacity: 0.25, scale: 0.75 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{
            type: 'timing',
            duration: 520,
            delay: i * 160,
            loop: true,
          }}
          style={styles.dot}
        />
      ))}
    </View>
  );
}

function AmbientGlow() {
  return (
    <MotiView
      pointerEvents="none"
      from={{ opacity: 0.2, scale: 0.85 }}
      animate={{ opacity: 0.55, scale: 1.15 }}
      transition={{ type: 'timing', duration: 2200, loop: true }}
      style={styles.glow}
    />
  );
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
        <MotiView
          style={styles.ringWrap}
          from={{ rotate: '0deg' }}
          animate={{ rotate: '360deg' }}
          transition={{ type: 'timing', duration: 2400, loop: true }}>
          <View style={styles.ring} />
        </MotiView>
        <MotiView
          from={{ opacity: 0, translateY: 12 }}
          animate={{ opacity: 1, translateY: 0 }}
          transition={{ type: 'timing', duration: 500 }}>
          <FeedAILogo variant="grid" size={useSystemFonts ? 'landing' : 'lg'} />
        </MotiView>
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
  },
  message: {
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 15,
    color: theme.text.primary,
    letterSpacing: 0.3,
  },
  subMessage: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 13,
    color: theme.text.muted,
    marginTop: -10,
  },
});
