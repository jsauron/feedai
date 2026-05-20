import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef } from 'react';
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { StyleCard } from '@/components/feed/StyleCard';
import { GradeIntensityPanel } from '@/components/styles/GradeIntensityPanel';
import { SCREEN_TOP_GAP } from '@/hooks/useScreenTopPadding';
import { Button } from '@/components/ui/Button';
import { getStyleById, NO_STYLE_ID, VISUAL_STYLES } from '@/constants/styles';
import { theme } from '@/constants/theme';
import { useTranslation } from '@/lib/language';
import { preloadStylePreviews } from '@/lib/style-preview-cache';
import { getLocalizedStyleCopy } from '@/lib/style-copy';
import { useFeedStore } from '@/stores/feedStore';
import { usePhotoStore } from '@/stores/photoStore';
import { useStyleStore } from '@/stores/styleStore';

export default function StylesScreen() {
  const router = useRouter();
  const { feedId } = useLocalSearchParams<{ feedId?: string }>();
  const importPhotos = usePhotoStore((s) => s.photos);
  const hasHydrated = useFeedStore((s) => s._hasHydrated);
  const reanalyzeFeed = useFeedStore((s) => (feedId ? s.getFeed(feedId) : undefined));
  const isReanalyze = Boolean(feedId && reanalyzeFeed);
  const photoCount = isReanalyze ? reanalyzeFeed!.photos.length : importPhotos.length;

  const selectedStyleId = useStyleStore((s) => s.selectedStyleId);
  const gradeIntensity = useStyleStore((s) => s.gradeIntensity);
  const setStyleId = useStyleStore((s) => s.setStyleId);
  const setGradeIntensity = useStyleStore((s) => s.setGradeIntensity);
  const { language, t } = useTranslation();

  const previewUri =
    isReanalyze && reanalyzeFeed?.photos[0]
      ? (reanalyzeFeed.photos[0].originalUri ?? reanalyzeFeed.photos[0].uri)
      : importPhotos[0]?.uri ?? null;

  useEffect(() => {
    if (!reanalyzeFeed) return;
    setStyleId(reanalyzeFeed.styleId);
    if (reanalyzeFeed.gradeIntensity != null) {
      setGradeIntensity(reanalyzeFeed.gradeIntensity);
    }
  }, [reanalyzeFeed?.id, setGradeIntensity, setStyleId]);

  useEffect(() => {
    if (!feedId || !hasHydrated || reanalyzeFeed) return;
    Alert.alert(t('styles_feedMissingTitle'), t('styles_feedMissingMessage'), [
      { text: t('common_ok'), onPress: () => router.replace('/(tabs)/styles') },
    ]);
  }, [feedId, hasHydrated, reanalyzeFeed, router]);

  const navigateToAnalyzeRef = useRef(false);

  const onGenerate = useCallback(() => {
    if (navigateToAnalyzeRef.current) {
      return;
    }
    navigateToAnalyzeRef.current = true;
    setTimeout(() => {
      navigateToAnalyzeRef.current = false;
    }, 3000);

    const runToken = Date.now();
    if (isReanalyze && feedId) {
      router.push(`/(tabs)/analyze?feedId=${feedId}&run=${runToken}`);
      return;
    }
    if (importPhotos.length === 0) {
      Alert.alert(t('styles_missingPhotosTitle'), t('styles_missingPhotosMessage'), [
        { text: t('tabs_import'), onPress: () => router.push('/(tabs)/import') },
      ]);
      return;
    }
    router.push(`/(tabs)/analyze?run=${runToken}`);
  }, [feedId, importPhotos.length, isReanalyze, router, t]);

  const currentStyle = getStyleById(selectedStyleId);
  const currentStyleCopy = currentStyle ? getLocalizedStyleCopy(currentStyle, language) : null;
  const noStyleSelected = selectedStyleId === NO_STYLE_ID;
  const recommendedStyleId = useMemo(() => {
    const source = isReanalyze ? reanalyzeFeed?.photos ?? [] : [];
    if (!source.length) return selectedStyleId;
    const categories = source.map((p) => p.scores?.category ?? 'lifestyle');
    const total = Math.max(1, categories.length);
    const portraitLike = categories.filter((c) => c === 'portrait' || c === 'selfie').length / total;
    const landscape = categories.filter((c) => c === 'landscape').length / total;
    const detail = categories.filter((c) => c === 'detail').length / total;
    if (landscape >= 0.45) return 'summer_europe';
    if (portraitLike >= 0.5) return 'soft_luxury';
    if (detail >= 0.35) return 'cinematic';
    return 'natural_editorial';
  }, [isReanalyze, reanalyzeFeed?.photos, selectedStyleId]);
  const showRecommendation = isReanalyze && Boolean(reanalyzeFeed?.photos.length);

  useEffect(() => {
    if (!previewUri) return;
    const preferred = [
      selectedStyleId,
      recommendedStyleId,
      'natural_editorial',
      'soft_luxury',
    ];
    const id = setTimeout(() => {
      preloadStylePreviews(previewUri, preferred, gradeIntensity);
    }, 450);
    return () => clearTimeout(id);
  }, [gradeIntensity, previewUri, recommendedStyleId, selectedStyleId]);

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Text style={styles.title}>{isReanalyze ? t('styles_reapplyTitle') : t('styles_title')}</Text>
          <Text style={styles.sub}>
            {isReanalyze
              ? t('styles_reapplySubtitle', { count: photoCount, plural: photoCount > 1 ? 's' : '' })
              : t('styles_subtitle')}
          </Text>
        </View>

        {showRecommendation ? (
          <View style={styles.recoCard}>
            <Text style={styles.recoLabel}>{t('styles_recommendationLabel')}</Text>
            <Text style={styles.recoValue}>
              {getStyleById(recommendedStyleId)?.emoji}{' '}
              {getStyleById(recommendedStyleId)
                ? getLocalizedStyleCopy(getStyleById(recommendedStyleId)!, language).name
                : recommendedStyleId}
            </Text>
            <Text style={styles.recoHint}>
              {t('styles_recommendationHint')}
            </Text>
          </View>
        ) : null}

        {noStyleSelected ? (
          <View style={styles.noStylePanel}>
            <Text style={styles.noStyleTitle}>{t('styles_noStylePanelTitle')}</Text>
            <Text style={styles.noStyleText}>{t('styles_noStylePanelBody')}</Text>
          </View>
        ) : (
          <View style={styles.panelBlock}>
            <GradeIntensityPanel
              styleId={selectedStyleId}
              previewSourceUri={previewUri}
              intensity={gradeIntensity}
              onIntensityChange={setGradeIntensity}
            />
            <Text style={styles.panelHint}>
              {t('styles_panelHint')}
            </Text>
          </View>
        )}

        <View style={styles.list}>
          {VISUAL_STYLES.map((s) => (
            <StyleCard
              key={s.id}
              style={s}
              selected={s.id === selectedStyleId}
              recommended={showRecommendation && s.id === recommendedStyleId}
              onPress={() => setStyleId(s.id)}
            />
          ))}
        </View>
      </ScrollView>

      <View style={styles.footer}>
        <Button
          title={
            isReanalyze
              ? t('styles_reapplyButton', { style: currentStyleCopy?.name ?? selectedStyleId })
              : t('styles_generate', { count: photoCount || 0, plural: photoCount > 1 ? 's' : '' })
          }
          onPress={onGenerate}
          disabled={photoCount === 0}
        />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: theme.bg.primary,
  },
  scroll: {
    paddingHorizontal: 24,
    paddingBottom: 22,
    gap: 14,
  },
  header: {
    paddingTop: SCREEN_TOP_GAP,
    paddingBottom: 12,
    gap: 8,
  },
  title: {
    fontFamily: 'PlayfairDisplay_700Bold',
    fontSize: 26,
    color: theme.text.primary,
  },
  sub: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 14,
    lineHeight: 20,
    color: theme.text.secondary,
  },
  recoCard: {
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: theme.border,
    backgroundColor: theme.bg.card,
    gap: 4,
  },
  recoLabel: {
    fontFamily: 'DMSans_500Medium',
    fontSize: 12,
    color: theme.text.muted,
  },
  recoValue: {
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 15,
    color: theme.text.primary,
  },
  recoHint: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 12,
    lineHeight: 17,
    color: theme.text.secondary,
  },
  panelBlock: {
    gap: 8,
  },
  panelHint: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 12,
    lineHeight: 17,
    color: theme.text.muted,
  },
  noStylePanel: {
    gap: 6,
    paddingVertical: 14,
    paddingHorizontal: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: theme.border,
    backgroundColor: theme.bg.card,
  },
  noStyleTitle: {
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 14,
    color: theme.text.primary,
  },
  noStyleText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 13,
    lineHeight: 18,
    color: theme.text.secondary,
  },
  list: {
    gap: 12,
  },
  footer: {
    paddingHorizontal: 24,
    paddingVertical: 16,
  },
});
