import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef } from 'react';
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { StyleCard } from '@/components/feed/StyleCard';
import { GradeIntensityPanel } from '@/components/styles/GradeIntensityPanel';
import { SCREEN_TOP_GAP } from '@/hooks/useScreenTopPadding';
import { Button } from '@/components/ui/Button';
import { getStyleById, VISUAL_STYLES } from '@/constants/styles';
import { theme } from '@/constants/theme';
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
    Alert.alert('Feed introuvable', 'Ce feed n’existe plus sur cet appareil.', [
      { text: 'OK', onPress: () => router.replace('/(tabs)/styles') },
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
      Alert.alert('Photos manquantes', 'Importe des photos avant de choisir un style.', [
        { text: 'Importer', onPress: () => router.push('/(tabs)/import') },
      ]);
      return;
    }
    router.push(`/(tabs)/analyze?run=${runToken}`);
  }, [feedId, importPhotos.length, isReanalyze, router]);

  const currentStyle = getStyleById(selectedStyleId);

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Text style={styles.title}>{isReanalyze ? 'Ré-appliquer un style' : 'Style visuel'}</Text>
          <Text style={styles.sub}>
            {isReanalyze
              ? `${photoCount} photo${photoCount > 1 ? 's' : ''} — choisis un preset, la direction artistique est intégrée automatiquement.`
              : 'Un preset = retouche, scoring et ambiance. Aucun réglage supplémentaire à saisir.'}
          </Text>
        </View>

        <GradeIntensityPanel
          styleId={selectedStyleId}
          previewSourceUri={previewUri}
          intensity={gradeIntensity}
          onIntensityChange={setGradeIntensity}
        />

        <View style={styles.list}>
          {VISUAL_STYLES.map((s) => (
            <StyleCard
              key={s.id}
              style={s}
              selected={s.id === selectedStyleId}
              onPress={() => setStyleId(s.id)}
            />
          ))}
        </View>
      </ScrollView>

      <View style={styles.footer}>
        <Button
          title={
            isReanalyze
              ? `Ré-appliquer « ${currentStyle?.name ?? selectedStyleId} »`
              : `Générer mon feed (${photoCount || 0} photo${photoCount > 1 ? 's' : ''})`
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
    paddingBottom: 16,
    gap: 10,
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
  list: {
    gap: 10,
  },
  footer: {
    paddingHorizontal: 24,
    paddingVertical: 16,
  },
});
