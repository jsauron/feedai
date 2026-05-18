import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AnalysisProgress } from '@/components/import/AnalysisProgress';
import { theme } from '@/constants/theme';
import { useTabBarHidden } from '@/hooks/useTabBarHidden';
import { runAddPhotosPipeline, runFullPipeline, type PipelineProgressUpdate } from '@/lib/api';
import { getFeatureFlags } from '@/lib/feature-flags';
import { mergePreservedPhotoFlags } from '@/lib/merge-feed-flags';
import { makePhotoId } from '@/lib/images';
import { useTranslation } from '@/lib/language';
import { persistFeedPhotos } from '@/lib/photo-storage';
import { feedPhotosToImported } from '@/lib/reanalyze';
import { getArtisticDirectionForStyle } from '@/lib/style-direction';
import { useFeedAddStore } from '@/stores/feedAddStore';
import type { ImportedPhoto } from '@/stores/photoStore';
import { useFeedStore } from '@/stores/feedStore';
import { usePhotoStore } from '@/stores/photoStore';
import { useStyleStore } from '@/stores/styleStore';

const INITIAL_PROGRESS: PipelineProgressUpdate = {
  step: 0,
  label: 'Analyse de tes photos…',
};

function showAnalyzeWarnings(
  warnings: string[],
  t: ReturnType<typeof useTranslation>['t'],
) {
  if (warnings.length === 0) return;
  const body =
    warnings.length <= 3
      ? warnings.join('\n')
      : `${warnings.slice(0, 3).join('\n')}\n${t('analyze_warningsMore', { count: warnings.length - 3 })}`;
  Alert.alert(t('analyze_warningsTitle', { count: warnings.length }), body, [{ text: t('common_ok') }]);
}

export default function AnalyzeScreen() {
  const router = useRouter();
  const { t } = useTranslation();
  const { feedId: paramFeedId, run: runParam, mode } = useLocalSearchParams<{
    feedId?: string;
    run?: string;
    mode?: string;
  }>();

  const isAddMode = mode === 'add' && Boolean(paramFeedId);
  const isReanalyze = Boolean(paramFeedId) && !isAddMode;

  useTabBarHidden(true);

  const [progress, setProgress] = useState<PipelineProgressUpdate>({
    step: 0,
    label: t('analyze_initial'),
  });
  const [error, setError] = useState<string | null>(null);
  const [running, setRunning] = useState(true);
  const [runId, setRunId] = useState(0);
  const [startedAt, setStartedAt] = useState(() => Date.now());

  const importPhotos = usePhotoStore((s) => s.photos);
  const styleFromStore = useStyleStore((s) => s.selectedStyleId);
  const gradeIntensity = useStyleStore((s) => s.gradeIntensity);
  const existingFeed = useFeedStore((s) => (paramFeedId ? s.getFeed(paramFeedId) : undefined));
  const addSessionPhotos = useFeedAddStore((s) => s.photos);
  const clearAddSession = useFeedAddStore((s) => s.clear);
  const addFeed = useFeedStore((s) => s.addFeed);
  const updateFeed = useFeedStore((s) => s.updateFeed);

  const [reanalyzePhotos, setReanalyzePhotos] = useState<ImportedPhoto[] | null>(null);
  const reanalyzeLoadKey = `${paramFeedId ?? ''}-${mode ?? ''}-${runParam ?? '0'}-${runId}`;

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

  const photos = isAddMode ? addSessionPhotos : isReanalyze ? (reanalyzePhotos ?? []) : importPhotos;

  const styleId = isAddMode && existingFeed ? existingFeed.styleId : styleFromStore;
  const artisticDirection = getArtisticDirectionForStyle(styleId);
  const activeGradeIntensity =
    isAddMode && existingFeed?.gradeIntensity != null
      ? existingFeed.gradeIntensity
      : gradeIntensity;

  const cancel = () => {
    if (running) {
      pipelineAbortRef.current?.abort();
      pipelineInFlight.current = false;
      setRunning(false);
    }
    if (isAddMode && paramFeedId) {
      clearAddSession();
      router.replace(`/(tabs)/feed/${paramFeedId}`);
      return;
    }
    if (isReanalyze && paramFeedId) {
      router.replace(`/(tabs)/styles?feedId=${paramFeedId}`);
      return;
    }
    router.replace('/(tabs)/styles');
  };

  const pipelineInFlight = useRef(false);
  const pipelineAbortRef = useRef<AbortController | null>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      pipelineAbortRef.current?.abort();
    };
  }, []);

  const runPipeline = useCallback(async () => {
    if (pipelineInFlight.current) {
      pipelineAbortRef.current?.abort();
    }
    pipelineInFlight.current = true;
    pipelineAbortRef.current?.abort();
    const abortController = new AbortController();
    pipelineAbortRef.current = abortController;
    const signal = abortController.signal;

    if ((isReanalyze || isAddMode) && !existingFeed) {
      setError(t('analyze_feedMissing'));
      setRunning(false);
      pipelineInFlight.current = false;
      return;
    }
    if (photos.length === 0) {
      setError(isAddMode ? t('analyze_noNewPhoto') : t('analyze_noPhoto'));
      setRunning(false);
      pipelineInFlight.current = false;
      return;
    }
    const flags = await getFeatureFlags();
    if (!flags.aiEnabled) {
      setError(t('analyze_aiDisabled'));
      setRunning(false);
      pipelineInFlight.current = false;
      return;
    }

    setRunning(true);
    setError(null);
    setProgress(
      isAddMode
        ? { step: 0, label: t('analyze_newPhotos') }
        : isReanalyze
          ? { step: 0, label: t('analyze_reanalyze') }
          : { step: 0, label: t('analyze_initial') },
    );
    setStartedAt(Date.now());

    const onProgress = (update: PipelineProgressUpdate) => {
      setProgress(update);
      if (__DEV__) {
        console.log('[FeedAI analyze]', update);
      }
    };

    try {
      if (isAddMode && paramFeedId && existingFeed) {
        const { merged, variants, addedCount, warnings } = await runAddPhotosPipeline(
          existingFeed.photos,
          photos,
          existingFeed.styleId,
          getArtisticDirectionForStyle(existingFeed.styleId),
          activeGradeIntensity,
          onProgress,
          { signal },
        );

        if (!mountedRef.current || signal.aborted) return;

        const existingIds = new Set(existingFeed.photos.map((p) => p.id));
        const newOnly = merged.filter((p) => !existingIds.has(p.id));
        const persistedNew = newOnly.length
          ? await persistFeedPhotos(newOnly, (current, total) => {
              setProgress({
                step: 4,
                label: t('analyze_finalizing'),
                photosProcessed: current,
                photoTotal: total,
              });
            })
          : [];

        updateFeed(paramFeedId, {
          photos: [...existingFeed.photos, ...persistedNew],
          variants,
          activeVariantIndex: existingFeed.activeVariantIndex,
        });
        clearAddSession();
        showAnalyzeWarnings(warnings, t);
        router.replace(`/(tabs)/feed/${paramFeedId}?added=${persistedNew.length}`);
        return;
      }

      const { analyzed, variants, warnings } = await runFullPipeline(
        photos,
        styleId,
        artisticDirection,
        activeGradeIntensity,
        onProgress,
        { signal },
      );

      if (!mountedRef.current || signal.aborted) return;

      const persistedPhotos = await persistFeedPhotos(analyzed, (current, total) => {
        setProgress({
          step: 4,
          label: t('analyze_finalizing'),
          photosProcessed: current,
          photoTotal: total,
        });
      });

      if (!mountedRef.current || signal.aborted) return;

      if (isReanalyze && paramFeedId && existingFeed) {
        const photosWithFlags = mergePreservedPhotoFlags(persistedPhotos, existingFeed.photos);
        const nextVariantIndex = Math.min(
          existingFeed.activeVariantIndex,
          Math.max(0, variants.length - 1),
        );
        updateFeed(paramFeedId, {
          photos: photosWithFlags,
          variants,
          activeVariantIndex: nextVariantIndex,
          styleId,
          artisticDirection,
          gradeIntensity: activeGradeIntensity,
        });
        showAnalyzeWarnings(warnings, t);
        router.replace(`/(tabs)/feed/${paramFeedId}`);
      } else {
        const feedId = makePhotoId();
        addFeed({
          id: feedId,
          styleId,
          artisticDirection,
          gradeIntensity: activeGradeIntensity,
          photos: persistedPhotos,
          variants,
          activeVariantIndex: 0,
          createdAt: new Date().toISOString(),
        });
        showAnalyzeWarnings(warnings, t);
        router.replace(`/(tabs)/feed/${feedId}`);
      }
    } catch (e) {
      if (!mountedRef.current || signal.aborted) return;
      const message = e instanceof Error ? e.message : t('common_unknownError');
      if (message === t('analyze_cancelled') || message === 'Analyse annulée.') return;
      setError(message);
      if (__DEV__) {
        console.error('[FeedAI analyze]', message);
      }
    } finally {
      setRunning(false);
      pipelineInFlight.current = false;
    }
  }, [
    activeGradeIntensity,
    addFeed,
    artisticDirection,
    clearAddSession,
    existingFeed,
    isAddMode,
    isReanalyze,
    paramFeedId,
    photos,
    router,
    styleId,
    updateFeed,
    t,
  ]);

  const runPipelineRef = useRef(runPipeline);
  runPipelineRef.current = runPipeline;

  const pipelineSession = `${paramFeedId ?? 'new'}-${mode ?? 'create'}-${runParam ?? '0'}-${runId}`;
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
      isAddMode
        ? { step: 0, label: t('analyze_newPhotos') }
        : isReanalyze
          ? { step: 0, label: t('analyze_reanalyze') }
          : { step: 0, label: t('analyze_initial') },
    );
    setStartedAt(Date.now());
    void runPipelineRef.current();
  }, [pipelineSession, isReanalyze, isAddMode, reanalyzePhotos]);

  const screenTitle = isAddMode
    ? t('analyze_addTitle')
    : isReanalyze
      ? t('analyze_reapplyTitle')
      : t('analyze_createTitle');

  const modeLabel = isAddMode ? t('analyze_newPhotosMode') : isReanalyze ? t('analyze_reanalyzeMode') : null;

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.topBar}>
        <Pressable onPress={cancel} hitSlop={12}>
          <Text style={styles.cancel}>{t('common_cancel')}</Text>
        </Pressable>
        {modeLabel ? <Text style={styles.modeLabel}>{modeLabel}</Text> : null}
      </View>
      <View style={styles.body}>
        <AnalysisProgress
          progress={progress}
          photoCount={photos.length}
          startedAt={startedAt}
          error={error}
          running={running}
          title={screenTitle}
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
