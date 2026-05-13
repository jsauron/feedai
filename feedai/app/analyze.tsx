import { useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AnalysisProgress } from '@/components/import/AnalysisProgress';
import { theme } from '@/constants/theme';
import { runFullPipeline } from '@/lib/api';
import { makePhotoId } from '@/lib/images';
import { persistFeedPhotos } from '@/lib/photo-storage';
import { useFeedStore } from '@/stores/feedStore';
import { usePhotoStore } from '@/stores/photoStore';
import { useStyleStore } from '@/stores/styleStore';

export default function AnalyzeScreen() {
  const router = useRouter();
  const ran = useRef(false);
  const [step, setStep] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const photos = usePhotoStore((s) => s.photos);
  const styleId = useStyleStore((s) => s.selectedStyleId);
  const artisticDirection = useStyleStore((s) => s.artisticDirection);
  const addFeed = useFeedStore((s) => s.addFeed);

  useEffect(() => {
    if (ran.current) return;
    ran.current = true;

    void (async () => {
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
        setError(e instanceof Error ? e.message : 'Erreur inconnue');
      }
    })();
  }, [addFeed, artisticDirection, photos, router, styleId]);

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.body}>
        <AnalysisProgress activeStep={step} error={error} />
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
