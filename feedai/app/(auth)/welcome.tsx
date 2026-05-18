import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { Dimensions, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Extrapolation,
  interpolate,
  type SharedValue,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
} from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { FeedAILogo } from '@/components/brand/FeedAILogo';
import { Button } from '@/components/ui/Button';
import { theme } from '@/constants/theme';
import { setOnboardingComplete } from '@/lib/onboarding';

const { width: WINDOW_WIDTH } = Dimensions.get('window');

const SLIDES = [
  {
    title: 'Un feed harmonieux',
    body: 'Transforme une galerie désorganisée en grille Instagram cohérente, premium et lisible en un geste.',
  },
  {
    title: 'IA, sans dénaturer',
    body: 'Sélection intelligente des meilleures photos et color grading — uniquement lumière, couleurs et ambiance.',
  },
  {
    title: 'Ton feed prêt en quelques minutes',
    body: 'Importe jusqu’à 50 photos, choisis un style parmi 9 presets, ajuste et exporte en haute résolution.',
  },
];

function Dot({ index, scrollX }: { index: number; scrollX: SharedValue<number> }) {
  const style = useAnimatedStyle(() => {
    const w = interpolate(
      scrollX.value,
      [(index - 1) * WINDOW_WIDTH, index * WINDOW_WIDTH, (index + 1) * WINDOW_WIDTH],
      [8, 28, 8],
      Extrapolation.CLAMP,
    );
    const opacity = interpolate(
      scrollX.value,
      [(index - 1) * WINDOW_WIDTH, index * WINDOW_WIDTH, (index + 1) * WINDOW_WIDTH],
      [0.35, 1, 0.35],
      Extrapolation.CLAMP,
    );
    return { width: w, opacity };
  });

  return <Animated.View style={[styles.dot, style]} />;
}

export default function WelcomeScreen() {
  const router = useRouter();
  const scrollX = useSharedValue(0);
  const [index, setIndex] = useState(0);
  const listRef = useRef<Animated.ScrollView>(null);

  const onScroll = useAnimatedScrollHandler({
    onScroll: (e) => {
      scrollX.value = e.contentOffset.x;
    },
  });

  const goNext = () => {
    if (index < SLIDES.length - 1) {
      const next = index + 1;
      listRef.current?.scrollTo({ x: next * WINDOW_WIDTH, animated: true });
      setIndex(next);
    } else {
      void finish();
    }
  };

  const finish = async () => {
    await setOnboardingComplete();
    router.replace('/(auth)/register');
  };

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.topBar}>
        <View style={styles.topBarSpacer} />
        <Pressable onPress={() => void finish()} hitSlop={12}>
          <Text style={styles.skip}>Passer</Text>
        </Pressable>
      </View>

      <View style={styles.landingHero}>
        <FeedAILogo variant="grid" size="landing" />
        <Text style={styles.heroTagline}>Ton feed Instagram, stylisé</Text>
      </View>

      <Animated.ScrollView
        ref={listRef}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onScroll={onScroll}
        scrollEventThrottle={16}
        style={styles.pager}
        onMomentumScrollEnd={(e) => {
          const i = Math.round(e.nativeEvent.contentOffset.x / WINDOW_WIDTH);
          setIndex(i);
        }}>
        {SLIDES.map((slide) => (
          <View key={slide.title} style={[styles.slide, { width: WINDOW_WIDTH }]}>
            <Text style={styles.title}>{slide.title}</Text>
            <Text style={styles.body}>{slide.body}</Text>
          </View>
        ))}
      </Animated.ScrollView>

      <View style={styles.footer}>
        <View style={styles.dots}>
          {SLIDES.map((_, i) => (
            <Dot key={i} index={i} scrollX={scrollX} />
          ))}
        </View>
        <Button title={index === SLIDES.length - 1 ? 'Créer mon compte' : 'Suivant'} onPress={goNext} />
        <View style={styles.legalLinks}>
          <Pressable onPress={() => router.push('/terms' as never)}>
            <Text style={styles.legalText}>Conditions</Text>
          </Pressable>
          <Pressable onPress={() => router.push('/privacy' as never)}>
            <Text style={styles.legalText}>Privacy Policy</Text>
          </Pressable>
        </View>
        <Pressable onPress={() => router.push('/(auth)/login')} style={styles.loginLink}>
          <Text style={styles.loginText}>Déjà un compte ? Connexion</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: theme.bg.primary,
  },
  topBar: {
    paddingHorizontal: 20,
    paddingTop: 4,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  topBarSpacer: {
    flex: 1,
  },
  skip: {
    color: theme.text.secondary,
    fontFamily: 'DMSans_500Medium',
    fontSize: 15,
  },
  landingHero: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 8,
    paddingBottom: 20,
    minHeight: 248,
  },
  heroTagline: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 15,
    color: theme.text.secondary,
    marginTop: 4,
  },
  pager: {
    flexGrow: 0,
    flexShrink: 1,
  },
  slide: {
    paddingHorizontal: 28,
    paddingTop: 8,
    justifyContent: 'flex-start',
  },
  title: {
    fontFamily: 'PlayfairDisplay_700Bold',
    fontSize: 28,
    lineHeight: 36,
    color: theme.text.primary,
    marginBottom: 12,
    textAlign: 'center',
  },
  body: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 16,
    lineHeight: 24,
    color: theme.text.secondary,
    textAlign: 'center',
  },
  footer: {
    paddingHorizontal: 24,
    paddingBottom: 12,
    gap: 16,
    marginTop: 'auto',
  },
  dots: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
  },
  dot: {
    height: 8,
    borderRadius: 4,
    backgroundColor: theme.accent.primary,
  },
  loginLink: {
    alignItems: 'center',
    paddingVertical: 8,
  },
  legalLinks: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 14,
    flexWrap: 'wrap',
  },
  legalText: {
    color: theme.accent.primary,
    fontFamily: 'DMSans_500Medium',
    fontSize: 12,
  },
  loginText: {
    color: theme.text.secondary,
    fontFamily: 'DMSans_400Regular',
    fontSize: 15,
  },
});
