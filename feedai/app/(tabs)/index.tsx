import { useRouter } from 'expo-router';
import { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { FeedGrid } from '@/components/feed/FeedGrid';
import { Button } from '@/components/ui/Button';
import { useScreenTopPadding } from '@/hooks/useScreenTopPadding';
import { theme } from '@/constants/theme';
import { useTranslation } from '@/lib/language';
import { useFeedStore } from '@/stores/feedStore';
import { usePublishStore } from '@/stores/publishStore';

export default function HomeScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const topPadding = useScreenTopPadding();
  const { t } = useTranslation();
  const currentFeedId = useFeedStore((s) => s.currentFeedId);
  const feed = useFeedStore((s) => (currentFeedId ? s.getFeed(currentFeedId) : undefined));
  const publishPlan = usePublishStore((s) => (feed?.id ? s.plans[feed.id] : undefined));
  const variant = feed?.variants[feed.activeVariantIndex];
  const scheduledCount = useMemo(
    () =>
      Object.values(publishPlan?.schedules ?? {}).filter((schedule) => schedule.scheduledAt)
        .length,
    [publishPlan?.schedules],
  );

  const steps = useMemo(
    () => [
      { n: 1, label: t('home_stepImport'), tab: '/(tabs)/import' as const },
      {
        n: 2,
        label: t('home_stepStyle'),
        tab: feed ? (`/(tabs)/styles?feedId=${feed.id}` as const) : ('/(tabs)/styles' as const),
      },
      {
        n: 3,
        label: t('home_stepFeed'),
        tab: feed ? (`/(tabs)/feed/${feed.id}` as const) : null,
      },
    ],
    [feed?.id, t],
  );

  const tabBarClearance = 56 + Math.max(insets.bottom, 8);
  const openFeed = () => {
    if (!feed) return;
    router.push(`/(tabs)/feed/${feed.id}`);
  };

  return (
    <View style={styles.safe}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.scrollContent,
          {
            paddingTop: topPadding,
            paddingBottom: tabBarClearance + 16,
          },
        ]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled">
        <Text style={styles.kicker}>{t('home_kicker')}</Text>
        <Text style={styles.title}>{t('home_title')}</Text>

        <View style={styles.steps}>
          {steps.map((step) => (
            <Pressable
              key={step.n}
              style={styles.step}
              disabled={!step.tab}
              onPress={step.tab ? () => router.push(step.tab!) : undefined}>
              <Text style={styles.stepNum}>{step.n}</Text>
              <Text style={styles.stepLabel}>{step.label}</Text>
            </Pressable>
          ))}
        </View>

        {feed && variant ? (
          <View style={styles.feedBlock}>
            <Text style={styles.body}>
              {t('home_lastFeedReady')}
            </Text>
            <View style={styles.feedPreviewWrap}>
              <FeedGrid photos={feed.photos} variant={variant} scoreDisplay="hidden" onSlotPress={openFeed} />
              <View style={styles.feedOverlay} pointerEvents="box-none">
                <Button title={t('home_openFeed')} style={styles.feedOverlayButton} onPress={openFeed} />
              </View>
            </View>
          </View>
        ) : (
          <Text style={styles.body}>
            {t('home_empty')}
          </Text>
        )}

        {feed ? (
          <View style={styles.ctaRow}>
            <Button
              title={t('home_planFeed')}
              style={styles.cta}
              onPress={() => router.push(`/(tabs)/feed/publish?id=${feed.id}`)}
            />
            {scheduledCount > 0 ? (
              <Button
                title={t('home_openPlanning')}
                variant="ghost"
                style={styles.ctaSecondary}
                onPress={() => router.push(`/(tabs)/feed/publish?id=${feed.id}`)}
              />
            ) : null}
            <Button
              title={t('home_reapplyStyle')}
              variant="ghost"
              style={styles.ctaSecondary}
              onPress={() => router.push(`/(tabs)/styles?feedId=${feed.id}`)}
            />
            <Button
              title={t('home_newFeed')}
              style={styles.cta}
              onPress={() => router.push('/(tabs)/import')}
            />
          </View>
        ) : (
          <Button
            title={t('home_start')}
            style={styles.cta}
            onPress={() => router.push('/(tabs)/import')}
          />
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: theme.bg.primary,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 24,
    gap: 16,
    flexGrow: 1,
  },
  kicker: {
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 13,
    color: theme.accent.primary,
    textTransform: 'uppercase',
  },
  title: {
    fontFamily: 'PlayfairDisplay_700Bold',
    fontSize: 30,
    lineHeight: 38,
    color: theme.text.primary,
  },
  steps: {
    flexDirection: 'row',
    gap: 8,
  },
  step: {
    flex: 1,
    minHeight: 56,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: theme.bg.card,
    borderWidth: 1,
    borderColor: theme.border,
    gap: 4,
  },
  stepNum: {
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 12,
    color: theme.accent.primary,
  },
  stepLabel: {
    fontFamily: 'DMSans_500Medium',
    fontSize: 12,
    color: theme.text.secondary,
  },
  feedBlock: {
    gap: 12,
  },
  feedPreviewWrap: {
    position: 'relative',
    alignItems: 'center',
  },
  feedOverlay: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(10,10,10,0.44)',
    zIndex: 2,
  },
  feedOverlayButton: {
    alignSelf: 'center',
    minHeight: 46,
    paddingVertical: 12,
    paddingHorizontal: 18,
  },
  body: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 16,
    lineHeight: 24,
    color: theme.text.secondary,
  },
  ctaRow: {
    marginTop: 8,
    gap: 10,
  },
  cta: {
    alignSelf: 'flex-start',
  },
  ctaSecondary: {
    alignSelf: 'flex-start',
  },
});
