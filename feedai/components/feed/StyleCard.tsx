import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { VisualStyle } from '@/constants/styles';
import { radii, shadowAccent, theme } from '@/constants/theme';

type Props = {
  style: VisualStyle;
  selected: boolean;
  recommended?: boolean;
  onPress: () => void;
};

const STYLE_SIGNALS: Record<string, string[]> = {
  natural_editorial: ['Fidèle', 'Léger', 'Magazine'],
  soft_luxury: ['Crème', 'Doux', 'Grain fin'],
  summer_europe: ['Chaud', 'Solaire', 'Vif'],
  sport_minimal: ['Net', 'Contrasté', 'Énergie'],
  cinematic: ['Teal', 'Ombres', 'Cinéma'],
  retro_instant: ['Chaud', 'Fade', 'Grain'],
  minimal_parisian: ['Beige', 'Mix N&B rare', 'Minimal'],
  editorial_bw: ['Édito', 'Mix N&B rare', 'Contraste'],
  moody: ['Sombre', 'Froid', 'Dramatique'],
};

export function StyleCard({ style, selected, recommended = false, onPress }: Props) {
  const signals = STYLE_SIGNALS[style.id] ?? [];
  const signalLine = signals.join(' · ');

  return (
    <Pressable
      onPress={onPress}
      style={[styles.card, selected && styles.cardSelected, selected && shadowAccent]}>
      <View style={styles.emojiWrap}>
        <Text style={styles.emoji}>{style.emoji}</Text>
      </View>
      <View style={styles.textWrap}>
        <Text style={styles.name}>{style.name}</Text>
        <Text style={styles.description} numberOfLines={3}>
          {style.description}
        </Text>
        {signalLine ? <Text style={styles.signalsText}>{signalLine}</Text> : null}
      </View>
      <View style={styles.rightMeta}>
        {recommended ? (
          <View style={styles.recommendedBadge}>
            <Text style={styles.recommendedText}>Recommandé</Text>
          </View>
        ) : null}
        {selected && <Text style={styles.check}>✓</Text>}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    padding: 18,
    borderRadius: radii.card,
    backgroundColor: theme.bg.card,
    borderWidth: 1,
    borderColor: theme.border,
  },
  cardSelected: {
    borderColor: theme.accent.primary,
    backgroundColor: theme.bg.elevated,
  },
  emojiWrap: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.bg.elevated,
    borderWidth: 1,
    borderColor: theme.border,
  },
  emoji: {
    fontSize: 24,
  },
  textWrap: {
    flex: 1,
    gap: 6,
  },
  name: {
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 16,
    color: theme.text.primary,
  },
  description: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 14,
    lineHeight: 20,
    color: theme.text.secondary,
  },
  signalsText: {
    fontFamily: 'DMSans_500Medium',
    fontSize: 12,
    color: theme.text.muted,
  },
  rightMeta: {
    alignItems: 'flex-end',
    gap: 6,
    maxWidth: 110,
  },
  recommendedBadge: {
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: theme.accent.muted,
    backgroundColor: theme.bg.elevated,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  recommendedText: {
    fontFamily: 'DMSans_500Medium',
    fontSize: 11,
    color: theme.accent.secondary,
  },
  check: {
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 18,
    color: theme.accent.primary,
  },
});
