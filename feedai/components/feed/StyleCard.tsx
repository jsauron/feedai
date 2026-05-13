import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { VisualStyle } from '@/constants/styles';
import { radii, shadowAccent, theme } from '@/constants/theme';

type Props = {
  style: VisualStyle;
  selected: boolean;
  onPress: () => void;
};

export function StyleCard({ style, selected, onPress }: Props) {
  return (
    <Pressable
      onPress={onPress}
      style={[styles.card, selected && styles.cardSelected, selected && shadowAccent]}>
      <Text style={styles.emoji}>{style.emoji}</Text>
      <View style={styles.textWrap}>
        <Text style={styles.name}>{style.name}</Text>
        <Text style={styles.description} numberOfLines={2}>
          {style.description}
        </Text>
      </View>
      {selected && <Text style={styles.check}>✓</Text>}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 16,
    borderRadius: radii.card,
    backgroundColor: theme.bg.card,
    borderWidth: 1,
    borderColor: theme.border,
  },
  cardSelected: {
    borderColor: theme.accent.primary,
    backgroundColor: theme.bg.elevated,
  },
  emoji: {
    fontSize: 28,
  },
  textWrap: {
    flex: 1,
    gap: 4,
  },
  name: {
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 16,
    color: theme.text.primary,
  },
  description: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 13,
    lineHeight: 18,
    color: theme.text.secondary,
  },
  check: {
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 18,
    color: theme.accent.primary,
  },
});
