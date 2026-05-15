import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AnalysisProgress } from '@/components/import/AnalysisProgress';
import { theme } from '@/constants/theme';
import { useTabBarHidden } from '@/hooks/useTabBarHidden';
import { API_BASE, runFullPipeline, type PipelineProgressUpdate } from '@/lib/api';
import { makePhotoId } from '@/lib/images';
import { persistFeedPhotos } from '@/lib/photo-storage';
import { feedPhotosToImported } from '@/lib/reanalyze';
import { getArtisticDirectionForStyle } from '@/lib/style-direction';
import type { ImportedPhoto } from '@/stores/photoStore';
import { useFeedStore } from '@/stores/feedStore';
import { usePhotoStore } from '@/stores/photoStore';
import { useStyleStore } from '@/stores/styleStore';

const INITIAL_PROGRESS: PipelineProgressUpdate = {
  step: 0,
  label: 'Analyse de tes photos…',
};

export default function AnalyzeScreen() {
  const router = useRouter();
  const { feedId: reanalyzeFeedId, run: runParam } = useLocalSearchParams<{
    feedId?: string;
    run?: string;
  }>();
  const isReanalyze = Boolean(reanalyzeFeedId);

  useTabBarHidden(true);

  const [progress, setProgress] = useState<PipelineProgressUpdate>(INITIAL_PROGRESS);
  const [error, setError] = useState<string | null>(null);
  const [running, setRunning] = useState(true);
  const [runId, setRunId] = useState(0);
  const [startedAt, setStartedAt] = useState(() => Date.now());

  const importPhotos = usePhotoStore((s) => s.photos);
  const styleFromStore = useStyleStore((s) => s.selectedStyleId);
  const gradeIntensity = useStyleStore((s) => s.gradeIntensity);
  const existingFeed = useFeedStore((s) =>
    reanalyzeFeedId ? s.getFeed(reanalyzeFeedId) : undefined,
  );
  const addFeed = useFeedStore((s) => s.addFeed);
  const updateFeed = useFeedStore((s) => s.updateFeed);

  const [reanalyzePhotos, setReanalyzePhotos] = useState<ImportedPhoto[] | null>(null);
  const reanalyzeLoadKey = `${reanalyzeFeedId ?? ''}-${runParam ?? '0'}-${runId}`;

  useEffect(() => {
    if (!isReanalyze || !existingFeed) {
      setReanalyzePhotos(null);
      return;
    }
    setReanalyzePhotos(null);
    let cancelled = false;
    void feedPhotosToImported(existingFeed.photos).then((mapped) => {
      if (!cancelled) setReanalyzePhotos(mapped);
    });
    return () => {
      cancelled = true;
    };
  }, [existingFeed, isReanalyze, reanalyzeLoadKey]);

  const photos = isReanalyze ? (reanalyzePhotos ?? []) : importPhotos;

  const styleId = styleFromStore;
  const artisticDirection = getArtisticDirectionForStyle(styleId);

  const cancel = () => {
    if (isReanalyze && reanalyzeFeedId) {
      router.replace(`/(tabs)/styles?feedId=${reanalyzeFeedId}`);
      return;
    }
    router.replace('/(tabs)/styles');
  };

  const pipelineInFlight = useRef(false);

  const runPipeline = useCallback(async () => {
    if (pipelineInFlight.current) {
      return;
    }
    pipelineInFlight.current = true;

    if (isReanalyze && !existingFeed) {
      setError('Feed introuvable.');
      setRunning(false);
      pipelineInFlight.current = false;
      return;
    }
    if (photos.length === 0) {
      setError('Aucune photo à analyser.');
      setRunning(false);
      pipelineInFlight.current = false;
      return;
    }

    setRunning(true);
    setError(null);
    setProgress(
      isReanalyze
        ? { step: 0, label: 'Ré-analyse du feed (style + carrousels)…' }
        : INITIAL_PROGRESS,
    );
    setStartedAt(Date.now());

    try {
      const { analyzed, variants } = await runFullPipeline(
        photos,
        styleId,
        artisticDirection,
        gradeIntensity,
        (update) => {
          setProgress(update);
          if (__DEV__) {
            console.log('[FeedAI analyze]', update);
          }
        },
      );

      const persistedPhotos = await persistFeedPhotos(analyzed, (current, total) => {
        setProgress({
          step: 4,
          label: 'Finalisation…',
          photosProcessed: current,
          photoTotal: total,
        });
      });

      if (isReanalyze && reanalyzeFeedId) {
        updateFeed(reanalyzeFeedId, {
          photos: persistedPhotos,
          variants,
          activeVariantIndex: 0,
          styleId,
          artisticDirection,
          gradeIntensity,
        });
        router.replace(`/(tabs)/feed/${reanalyzeFeedId}`);
      } else {
        const feedId = makePhotoId();
        addFeed({
          id: feedId,
          styleId,
          artisticDirection,
          gradeIntensity,
          photos: persistedPhotos,
          variants,
          activeVariantIndex: 0,
          createdAt: new Date().toISOString(),
        });
        router.replace(`/(tabs)/feed/${feedId}`);
      }
    } catch (e) {
      const message = e instanceof Error ? e.message : 'Erreur inconnue';
      setError(message);
      if (__DEV__) {
        console.error('[FeedAI analyze]', message);
      }
    } finally {
      setRunning(false);
      pipelineInFlight.current = false;
    }
  }, [
    addFeed,
    artisticDirection,
    existingFeed,
    gradeIntensity,
    isReanalyze,
    photos,
    reanalyzeFeedId,
    router,
    styleId,
    updateFeed,
  ]);

  const runPipelineRef = useRef(runPipeline);
  runPipelineRef.current = runPipeline;

  /**
   * Clé de session : l’onglet analyze reste monté (tabs) — sans `run` dans l’URL,
   * une ré-analyse réaffichait l’écran « Terminé » sans relancer le pipeline.
   */
  const pipelineSession = `${reanalyzeFeedId ?? 'new'}-${runParam ?? '0'}-${runId}`;
  const startedSession = useRef<string | null>(null);

  useEffect(() => {
    if (isReanalyze && reanalyzePhotos === null) {
      return;
    }
    if (startedSession.current === pipelineSession) {
      return;
    }
    startedSession.current = pipelineSession;
    pipelineInFlight.current = false;
    setError(null);
    setRunning(true);
    setProgress(
      isReanalyze
        ? { step: 0, label: 'Ré-analyse du feed (style + carrousels)…' }
        : INITIAL_PROGRESS,
    );
    setStartedAt(Date.now());
    void runPipelineRef.current();
  }, [pipelineSession, isReanalyze, reanalyzePhotos]);

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.topBar}>
        <Pressable onPress={cancel} hitSlop={12} disabled={running && !error}>
          <Text style={[styles.cancel, running && !error && styles.cancelDisabled]}>Annuler</Text>
        </Pressable>
        {isReanalyze ? (
          <Text style={styles.modeLabel}>Ré-analyse IA</Text>
        ) : null}
      </View>
      <View style={styles.body}>
        <AnalysisProgress
          progress={progress}
          photoCount={photos.length}
          startedAt={startedAt}
          error={error}
          apiBase={API_BASE}
          running={running}
          title={isReanalyze ? 'Ré-application du style' : 'Création de ton feed'}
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
  topBar: {
    paddingHorizontal: 20,
    paddingBottom: 4,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  modeLabel: {
    fontFamily: 'DMSans_500Medium',
    fontSize: 13,
    color: theme.text.muted,
  },
  cancel: {
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 16,
    color: theme.accent.primary,
  },
  cancelDisabled: {
    opacity: 0.45,
  },
  body: {
    flex: 1,
    justifyContent: 'center',
  },
});
