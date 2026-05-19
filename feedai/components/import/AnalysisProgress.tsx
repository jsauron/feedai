import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { ProgressBar } from '@/components/ui/ProgressBar';
import { theme } from '@/constants/theme';
import {
  estimatePipelineSeconds,
  type PipelineProgressUpdate,
} from '@/lib/api';
import { useTranslation } from '@/lib/language';

type Props = {
  progress: PipelineProgressUpdate;
  photoCount: number;
  startedAt: number;
  error?: string | null;
  running?: boolean;
  onRetry?: () => void;
  /** Titre affiché (ex. ré-application de style). */
  title?: string;
};

function formatRemaining(seconds: number, t: ReturnType<typeof useTranslation>['t']): string {
  if (seconds >= 120) {
    const min = Math.ceil(seconds / 60);
    return t('progress_remaining', { value: `${min} min` });
  }
  if (seconds >= 60) {
    return t('progress_remaining', { value: '1 min' });
  }
  return t('progress_remaining', { value: `${Math.max(5, Math.ceil(seconds))} s` });
}

function buildStatusLine(
  progress: PipelineProgressUpdate,
  photoCount: number,
  t: ReturnType<typeof useTranslation>['t'],
): string | null {
  if (progress.step === 0 && progress.batchTotal && progress.batchTotal > 0) {
    const lot = progress.batchIndex ?? 1;
    const processed = progress.photosProcessed ?? 0;
    return t('progress_batch', {
      batch: lot,
      total: progress.batchTotal,
      done: processed,
      photos: photoCount,
    });
  }
  if (progress.step === 4 && progress.photoTotal) {
    const current = progress.photosProcessed ?? 0;
    return t('progress_saving', { current, total: progress.photoTotal });
  }
  return null;
}

function computeProgressFraction(progress: PipelineProgressUpdate, stepCount: number): number {
  const analyzeWeight = 0.72;
  if (progress.step === 0 && progress.batchTotal && progress.batchTotal > 0) {
    const processed = progress.photosProcessed ?? 0;
    const photoTotal = progress.photoTotal && progress.photoTotal > 0 ? progress.photoTotal : 1;
    const batchStart = Math.max(0, (progress.batchIndex ?? 1) - 1);
    const batchFloor = batchStart / progress.batchTotal;
    const processedFraction = Math.max(batchFloor, processed / photoTotal);
    return Math.min(0.95, processedFraction * analyzeWeight);
  }
  const base = (progress.step + 1) / stepCount;
  if (progress.step === 4 && progress.photoTotal) {
    const savePart = ((progress.photosProcessed ?? 0) / progress.photoTotal) * (1 / stepCount);
    return Math.min(0.99, (progress.step / stepCount) + savePart);
  }
  return base;
}

function computeVisualStep(
  progress: PipelineProgressUpdate,
  progressFraction: number,
  running: boolean,
  error?: string | null,
): number {
  if (progress.step > 0) return progress.step;
  if (error) return progress.step;
  if (progressFraction >= 0.82 && !running) return 4;
  if (progressFraction >= 0.66) return 3;
  if (progressFraction >= 0.44) return 2;
  if (progressFraction >= 0.22) return 1;
  return 0;
}

export function AnalysisProgress({
  progress,
  photoCount,
  startedAt,
  error,
  running,
  onRetry,
  title,
}: Props) {
  const { t } = useTranslation();
  const resolvedTitle = title ?? t('analyze_createTitle');
  const steps = [
    { step: 0, label: t('pipeline_step0') },
    { step: 1, label: t('pipeline_step1') },
    { step: 2, label: t('pipeline_step2') },
    { step: 3, label: t('pipeline_step3') },
    { step: 4, label: t('pipeline_step4') },
  ];
  const [now, setNow] = useState(Date.now());
  const [displayStep, setDisplayStep] = useState(progress.step);

  useEffect(() => {
    if (!running || error) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [running, error]);

  useEffect(() => {
    if (!running || error) {
      setDisplayStep(progress.step);
      return;
    }
    if (progress.step < displayStep) {
      setDisplayStep(progress.step);
      return;
    }
    if (progress.step <= displayStep) return;
    let current = displayStep;
    const id = setInterval(() => {
      current += 1;
      setDisplayStep(current);
      if (current >= progress.step) clearInterval(id);
    }, 320);
    return () => clearInterval(id);
  }, [displayStep, error, progress.step, running]);

  const progressFraction = computeProgressFraction(progress, steps.length);
  const totalEstimate = estimatePipelineSeconds(photoCount);
  const elapsedSec = (now - startedAt) / 1000;
  const remainingSec = Math.max(0, totalEstimate - elapsedSec);
  const timeDrivenFraction =
    running && !error
      ? Math.min(0.86, elapsedSec / Math.max(10, totalEstimate))
      : progressFraction;
  const visualProgressFraction = Math.max(progressFraction, timeDrivenFraction);

  const etaText = useMemo(() => {
    if (!running || error) {
      return error ? t('progress_failed') : t('common_done');
    }
    if (progress.step === 0 && photoCount > 0) {
      return formatRemaining(remainingSec, t);
    }
    if (remainingSec > 0) {
      return formatRemaining(remainingSec, t);
    }
    return t('common_loading');
  }, [running, error, progress.step, photoCount, remainingSec, t]);

  const statusLine = buildStatusLine(progress, photoCount, t);
  const visualStep = Math.max(
    displayStep,
    computeVisualStep(progress, visualProgressFraction, Boolean(running), error),
  );
  const activeStep = Math.min(visualStep, steps.length - 1);

  return (
    <View style={styles.wrap}>
      <Text style={styles.title}>{resolvedTitle}</Text>
      <Text style={styles.eta}>{etaText}</Text>
      {statusLine ? <Text style={styles.status}>{statusLine}</Text> : null}

      {running && !error ? (
        <ActivityIndicator color={theme.accent.primary} style={styles.spinner} />
      ) : null}

      <ProgressBar progress={visualProgressFraction} />

      <View style={styles.steps}>
        {steps.map((step, i) => {
          const done = i < activeStep;
          const active = i === activeStep;
          return (
            <View
              key={step.label}
              style={done || active ? styles.stepVisible : styles.stepMuted}>
              <View style={styles.stepRow}>
                <Text style={[styles.bullet, active && styles.bulletActive, done && styles.bulletDone]}>
                  {done ? '✓' : active ? '◎' : '○'}
                </Text>
                <Text style={[styles.stepLabel, active && styles.stepLabelActive]}>
                  {step.label}
                </Text>
              </View>
            </View>
          );
        })}
      </View>

      {running && !error && photoCount > 0 ? (
        <Text style={styles.hint}>
          {t('progress_hint')}
        </Text>
      ) : null}

      {error ? (
        <>
          <Text style={styles.error}>{error}</Text>
          {onRetry ? (
            <Pressable onPress={onRetry} style={styles.retry}>
              <Text style={styles.retryText}>{t('common_retry')}</Text>
            </Pressable>
          ) : null}
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flex: 1,
    padding: 24,
    gap: 20,
    justifyContent: 'center',
  },
  title: {
    fontFamily: 'PlayfairDisplay_700Bold',
    fontSize: 28,
    color: theme.text.primary,
    textAlign: 'center',
  },
  eta: {
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 15,
    color: theme.accent.secondary,
    textAlign: 'center',
  },
  status: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 13,
    color: theme.text.secondary,
    textAlign: 'center',
    marginTop: -8,
  },
  hint: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 12,
    color: theme.text.muted,
    textAlign: 'center',
    lineHeight: 18,
  },
  spinner: {
    marginTop: -8,
  },
  steps: {
    marginTop: 12,
    gap: 14,
  },
  stepRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  stepVisible: {
    opacity: 1,
  },
  stepMuted: {
    opacity: 0.45,
  },
  bullet: {
    width: 24,
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 16,
    color: theme.text.muted,
    textAlign: 'center',
  },
  bulletActive: {
    color: theme.accent.primary,
  },
  bulletDone: {
    color: theme.success,
  },
  stepLabel: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 16,
    color: theme.text.secondary,
    flex: 1,
  },
  stepLabelActive: {
    fontFamily: 'DMSans_600SemiBold',
    color: theme.text.primary,
  },
  error: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 13,
    lineHeight: 19,
    color: theme.error,
    textAlign: 'center',
    marginTop: 8,
  },
  retry: {
    alignSelf: 'center',
    marginTop: 8,
    minHeight: 44,
    justifyContent: 'center',
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: 100,
    borderWidth: 1,
    borderColor: theme.accent.primary,
  },
  retryText: {
    fontFamily: 'DMSans_600SemiBold',
    color: theme.accent.primary,
    fontSize: 15,
  },
});
