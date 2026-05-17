import { StyleSheet, Text, View } from 'react-native';

import { theme } from '@/constants/theme';
import type { FeedPhoto, PhotoScores } from '@/stores/feedStore';

const CATEGORY_LABELS: Record<string, string> = {
  portrait: 'Portrait',
  selfie: 'Selfie',
  animal: 'Animal',
  landscape: 'Paysage',
  lifestyle: 'Lifestyle',
  sport: 'Sport',
  detail: 'Détail',
};

type Props = {
  photo: FeedPhoto;
  styleName: string;
  slotLabel?: string;
  slotReason?: string;
};

function ScoreRow({ label, value }: { label: string; value: number }) {
  return (
    <View style={styles.metricRow}>
      <Text style={styles.metricLabel}>{label}</Text>
      <View style={styles.metricBarTrack}>
        <View style={[styles.metricBarFill, { width: `${Math.min(100, Math.max(0, value))}%` }]} />
      </View>
      <Text style={styles.metricValue}>{value}</Text>
    </View>
  );
}

function formatCategory(category: string): string {
  return CATEGORY_LABELS[category] ?? category;
}

export function PhotoAnalysisPanel({ photo, styleName, slotLabel, slotReason }: Props) {
  const s: PhotoScores = photo.scores;

  return (
    <View style={styles.panel}>
      <Text style={styles.panelTitle}>Analyse & publication</Text>

      <View style={styles.overallRow}>
        <Text style={styles.overallLabel}>Score global</Text>
        <Text style={styles.overallValue}>{s.overall}</Text>
        <Text style={styles.overallMax}>/100</Text>
      </View>

      <View style={styles.overallTrack}>
        <View style={[styles.overallFill, { width: `${s.overall}%` }]} />
      </View>

      <View style={styles.metrics}>
        <ScoreRow label="Netteté" value={s.sharpness} />
        <ScoreRow label="Exposition" value={s.exposure} />
        <ScoreRow label="Composition" value={s.composition} />
        <ScoreRow label="Esthétique" value={s.aesthetic} />
        <ScoreRow label="Naturel" value={s.naturalness} />
      </View>

      <View style={styles.meta}>
        <View style={styles.metaChip}>
          <Text style={styles.metaChipText}>{formatCategory(s.category)}</Text>
        </View>
        {s.reject ? (
          <View style={[styles.metaChip, styles.metaChipWarn]}>
            <Text style={styles.metaChipTextWarn}>Sous le seuil feed</Text>
          </View>
        ) : (
          <View style={styles.metaChip}>
            <Text style={styles.metaChipText}>Retenue</Text>
          </View>
        )}
      </View>

      <Text style={styles.reason}>{s.reason}</Text>

      <View style={styles.divider} />

      <Text style={styles.metaLine}>
        <Text style={styles.metaKey}>Style · </Text>
        {styleName}
      </Text>
      {slotLabel ? (
        <Text style={styles.metaLine}>
          <Text style={styles.metaKey}>Publication · </Text>
          {slotLabel}
        </Text>
      ) : null}
      {slotReason ? (
        <Text style={styles.metaLine}>
          <Text style={styles.metaKey}>Organisation · </Text>
          {slotReason}
        </Text>
      ) : null}
      {photo.width > 0 && photo.height > 0 ? (
        <Text style={styles.metaLine}>
          <Text style={styles.metaKey}>Dimensions · </Text>
          {photo.width}×{photo.height}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  panel: {
    marginTop: 12,
    padding: 14,
    borderRadius: 12,
    backgroundColor: theme.bg.card,
    borderWidth: 1,
    borderColor: theme.border,
    gap: 10,
  },
  panelTitle: {
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 14,
    color: theme.text.primary,
  },
  overallRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 4,
  },
  overallLabel: {
    flex: 1,
    fontFamily: 'DMSans_400Regular',
    fontSize: 13,
    color: theme.text.secondary,
  },
  overallValue: {
    fontFamily: 'PlayfairDisplay_700Bold',
    fontSize: 28,
    color: theme.accent.primary,
  },
  overallMax: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 13,
    color: theme.text.muted,
  },
  overallTrack: {
    height: 4,
    borderRadius: 2,
    backgroundColor: theme.border,
    overflow: 'hidden',
  },
  overallFill: {
    height: '100%',
    backgroundColor: theme.accent.primary,
    borderRadius: 2,
  },
  metrics: {
    gap: 8,
  },
  metricRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  metricLabel: {
    width: 88,
    fontFamily: 'DMSans_400Regular',
    fontSize: 12,
    color: theme.text.secondary,
  },
  metricBarTrack: {
    flex: 1,
    height: 4,
    borderRadius: 2,
    backgroundColor: theme.bg.elevated,
    overflow: 'hidden',
  },
  metricBarFill: {
    height: '100%',
    backgroundColor: theme.accent.muted,
    borderRadius: 2,
  },
  metricValue: {
    width: 28,
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 12,
    color: theme.text.primary,
    textAlign: 'right',
  },
  meta: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  metaChip: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 100,
    backgroundColor: theme.bg.elevated,
    borderWidth: 1,
    borderColor: theme.border,
  },
  metaChipWarn: {
    borderColor: theme.error,
  },
  metaChipText: {
    fontFamily: 'DMSans_500Medium',
    fontSize: 11,
    color: theme.text.secondary,
  },
  metaChipTextWarn: {
    fontFamily: 'DMSans_500Medium',
    fontSize: 11,
    color: theme.error,
  },
  reason: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 13,
    lineHeight: 19,
    color: theme.text.secondary,
  },
  divider: {
    height: 1,
    backgroundColor: theme.border,
    marginVertical: 2,
  },
  metaLine: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 12,
    lineHeight: 18,
    color: theme.text.muted,
  },
  metaKey: {
    fontFamily: 'DMSans_600SemiBold',
    color: theme.text.secondary,
  },
});
