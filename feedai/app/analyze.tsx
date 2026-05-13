import { useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AnalysisProgress } from '@/components/import/AnalysisProgress';
import { theme } from '@/constants/theme';
import { API_BASE, runFullPipeline } from '@/lib/api';
import { makePhotoId } from '@/lib/images';
import { persistFeedPhotos } from '@/lib/photo-storage';
import { useFeedStore } from '@/stores/feedStore';
import { usePhotoStore } from '@/stores/photoStore';
import { useStyleStore } from '@/stores/styleStore';

export default function AnalyzeScreen() {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [running, setRunning] = useState(true);
  const [runId, setRunId] = useState(0);

  const photos = usePhotoStore((s) => s.photos);
  const styleId = useStyleStore((s) => s.selectedStyleId);
  const artisticDirection = useStyleStore((s) => s.artisticDirection);
  const addFeed = useFeedStore((s) => s.addFeed);

  const runPipeline = useCallback(async () => {
    setRunning(true);
    setError(null);
    setStep(0);

    try {
      const { analyzed, variants } = await runFullPipeline(
        photos,
        styleId,
        artisticDirection,
        setStep,
      );

      const feedId = makePhotoId();
      const persistedPhotos = await persistFeedPhotos(analyzed);
      addFeed({
        id: feedId,
        styleId,
        artisticDirection,
        photos: persistedPhotos,
        variants,
        activeVariantIndex: 0,
        createdAt: new Date().toISOString(),
      });

      router.replace(`/feed/${feedId}`);
    } catch (e) {
      const message = e instanceof Error ? e.message : 'Erreur inconnue';
      setError(message);
      if (__DEV__) {
        console.error('[FeedAI analyze]', message);
      }
    } finally {
      setRunning(false);
    }
  }, [addFeed, artisticDirection, photos, router, styleId]);

  useEffect(() => {
    void runPipeline();
  }, [runId, runPipeline]);

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.body}>
        <AnalysisProgress
          activeStep={step}
          error={error}
          apiBase={API_BASE}
          running={running}
          onRetry={() => setRunId((n) => n + 1)}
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
  body: {
    flex: 1,
    justifyContent: 'center',
  },
});
