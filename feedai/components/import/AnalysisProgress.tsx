import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { ProgressBar } from '@/components/ui/ProgressBar';
import { theme } from '@/constants/theme';
import {
  estimatePipelineSeconds,
  getPipelineSteps,
  type PipelineProgressUpdate,
} from '@/lib/api';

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

function formatRemaining(seconds: number): string {
  if (seconds >= 120) {
    const min = Math.ceil(seconds / 60);
    return `~${min} min restantes`;
  }
  if (seconds >= 60) {
    return '~1 min restante';
  }
  return `~${Math.max(5, Math.ceil(seconds))} s restantes`;
}

function buildStatusLine(progress: PipelineProgressUpdate, photoCount: number): string | null {
  if (progress.step === 0 && progress.batchTotal && progress.batchTotal > 0) {
    const lot = progress.batchIndex ?? 1;
    const processed = progress.photosProcessed ?? 0;
    return `Lot ${lot}/${progress.batchTotal} · ${processed}/${photoCount} photos envoyées et analysées`;
  }
  if (progress.step === 4 && progress.photoTotal) {
    const current = progress.photosProcessed ?? 0;
    return `Enregistrement ${current}/${progress.photoTotal}`;
  }
  return null;
}

function computeProgressFraction(progress: PipelineProgressUpdate, stepCount: number): number {
  const analyzeWeight = 0.72;
  if (progress.step === 0 && progress.batchTotal && progress.batchTotal > 0) {
    const batchDone = (progress.batchIndex ?? 1) - 1;
    const inBatch =
      progress.photoTotal && progress.photoTotal > 0
        ? (progress.photosProcessed ?? 0) / progress.photoTotal / progress.batchTotal
        : 0;
    return Math.min(0.95, (batchDone / progress.batchTotal + inBatch) * analyzeWeight);
  }
  const base = (progress.step + 1) / stepCount;
  if (progress.step === 4 && progress.photoTotal) {
    const savePart = ((progress.photosProcessed ?? 0) / progress.photoTotal) * (1 / stepCount);
    return Math.min(0.99, (progress.step / stepCount) + savePart);
  }
  return base;
}

export function AnalysisProgress({
  progress,
  photoCount,
  startedAt,
  error,
  running,
  onRetry,
  title = 'Création de ton feed',
}: Props) {
  const steps = getPipelineSteps();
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

  const etaText = useMemo(() => {
    if (!running || error) {
      return error ? 'Échec de la connexion au serveur' : 'Terminé';
    }
    if (progress.step === 0 && photoCount > 0) {
      return formatRemaining(remainingSec);
    }
    if (remainingSec > 0) {
      return formatRemaining(remainingSec);
    }
    return 'Encore un instant…';
  }, [running, error, progress.step, photoCount, remainingSec]);

  const statusLine = buildStatusLine(progress, photoCount);
  const activeStep = Math.min(displayStep, steps.length - 1);

  return (
    <View style={styles.wrap}>
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.eta}>{etaText}</Text>
      {statusLine ? <Text style={styles.status}>{statusLine}</Text> : null}

      {running && !error ? (
        <ActivityIndicator color={theme.accent.primary} style={styles.spinner} />
      ) : null}

      <ProgressBar progress={progressFraction} />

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
                  {active && progress.label ? progress.label : step.label}
                </Text>
              </View>
            </View>
          );
        })}
      </View>

      {running && !error && photoCount > 0 ? (
        <Text style={styles.hint}>
          L’analyse peut prendre plusieurs minutes selon le nombre de photos et la connexion.
        </Text>
      ) : null}

      {error ? (
        <>
          <Text style={styles.error}>{error}</Text>
          {onRetry ? (
            <Pressable onPress={onRetry} style={styles.retry}>
              <Text style={styles.retryText}>Réessayer</Text>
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
