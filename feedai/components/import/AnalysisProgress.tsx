import { MotiView } from 'moti';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { ProgressBar } from '@/components/ui/ProgressBar';
import { theme } from '@/constants/theme';
import { getPipelineSteps } from '@/lib/api';

type Props = {
  activeStep: number;
  error?: string | null;
  apiBase?: string;
  running?: boolean;
  onRetry?: () => void;
};

export function AnalysisProgress({ activeStep, error, apiBase, running, onRetry }: Props) {
  const steps = getPipelineSteps();
  const progress = (activeStep + 1) / steps.length;

  return (
    <View style={styles.wrap}>
      <Text style={styles.title}>Création de ton feed</Text>
      <Text style={styles.eta}>
        {running && !error
          ? `Environ ${Math.max(1, steps.length - activeStep) * 8}s restantes`
          : error
            ? 'Échec de la connexion au serveur'
            : 'Terminé'}
      </Text>

      {running && !error ? (
        <ActivityIndicator color={theme.accent.primary} style={styles.spinner} />
      ) : null}

      <ProgressBar progress={progress} />

      <View style={styles.steps}>
        {steps.map((step, i) => {
          const done = i < activeStep;
          const active = i === activeStep;
          return (
            <MotiView
              key={step.label}
              animate={{ opacity: done || active ? 1 : 0.45 }}
              transition={{ type: 'timing', duration: 300 }}>
              <View style={styles.stepRow}>
                <Text style={[styles.bullet, active && styles.bulletActive, done && styles.bulletDone]}>
                  {done ? '✓' : active ? '◎' : '○'}
                </Text>
                <Text style={[styles.stepLabel, active && styles.stepLabelActive]}>{step.label}</Text>
              </View>
            </MotiView>
          );
        })}
      </View>

      {__DEV__ && apiBase ? (
        <Text style={styles.debug}>API : {apiBase}</Text>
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
    fontFamily: 'DMSans_400Regular',
    fontSize: 14,
    color: theme.text.secondary,
    textAlign: 'center',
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
  },
  stepLabelActive: {
    fontFamily: 'DMSans_600SemiBold',
    color: theme.text.primary,
  },
  debug: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 11,
    color: theme.text.muted,
    textAlign: 'center',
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
