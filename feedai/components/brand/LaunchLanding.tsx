import { Animated, Easing, StyleSheet, Text, View } from 'react-native';
import { useEffect, useMemo, useRef } from 'react';

import { theme } from '@/constants/theme';
import { useTranslation } from '@/lib/language';

import { FeedAILogo } from './FeedAILogo';

export function LaunchLanding() {
  const { t } = useTranslation();
  const glowPulse = useRef(new Animated.Value(0)).current;
  const logoFloat = useRef(new Animated.Value(0)).current;
  const ringSpin = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const pulseLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(glowPulse, {
          toValue: 1,
          duration: 1200,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.timing(glowPulse, {
          toValue: 0,
          duration: 1200,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
      ]),
    );
    const floatLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(logoFloat, {
          toValue: 1,
          duration: 1800,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(logoFloat, {
          toValue: 0,
          duration: 1800,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ]),
    );
    const spinLoop = Animated.loop(
      Animated.timing(ringSpin, {
        toValue: 1,
        duration: 3400,
        easing: Easing.linear,
        useNativeDriver: true,
      }),
    );

    pulseLoop.start();
    floatLoop.start();
    spinLoop.start();

    return () => {
      pulseLoop.stop();
      floatLoop.stop();
      spinLoop.stop();
    };
  }, [glowPulse, logoFloat, ringSpin]);

  const glowStyle = useMemo(
    () => ({
      transform: [
        {
          scale: glowPulse.interpolate({
            inputRange: [0, 1],
            outputRange: [0.92, 1.08],
          }),
        },
      ],
      opacity: glowPulse.interpolate({
        inputRange: [0, 1],
        outputRange: [0.12, 0.2],
      }),
    }),
    [glowPulse],
  );

  const logoStyle = useMemo(
    () => ({
      transform: [
        {
          translateY: logoFloat.interpolate({
            inputRange: [0, 1],
            outputRange: [4, -6],
          }),
        },
      ],
    }),
    [logoFloat],
  );

  const ringStyle = useMemo(
    () => ({
      transform: [
        {
          rotate: ringSpin.interpolate({
            inputRange: [0, 1],
            outputRange: ['0deg', '360deg'],
          }),
        },
      ],
    }),
    [ringSpin],
  );

  return (
    <View style={styles.screen}>
      <Animated.View style={[styles.glow, glowStyle]} />
      <Animated.View style={[styles.ring, ringStyle]} />
      <Animated.View style={logoStyle}>
        <FeedAILogo variant="grid" size="landing" />
      </Animated.View>
      <Text style={styles.title}>FeedAI Studio</Text>
      <Text style={styles.subtitle}>{t('welcome_tagline')}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: theme.bg.primary,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  glow: {
    position: 'absolute',
    width: 320,
    height: 320,
    borderRadius: 160,
    backgroundColor: theme.accent.primary,
  },
  ring: {
    position: 'absolute',
    width: 248,
    height: 248,
    borderRadius: 124,
    borderWidth: 1.5,
    borderColor: 'rgba(201, 169, 110, 0.16)',
    borderTopColor: theme.accent.primary,
    borderRightColor: 'rgba(201, 169, 110, 0.45)',
  },
  title: {
    marginTop: 12,
    fontFamily: 'PlayfairDisplay_700Bold',
    fontSize: 30,
    color: theme.text.primary,
    letterSpacing: 0.3,
  },
  subtitle: {
    marginTop: 6,
    fontFamily: 'DMSans_400Regular',
    fontSize: 13,
    color: theme.text.muted,
  },
});
