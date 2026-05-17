import { Pressable, StyleSheet, Text, View } from 'react-native';

import { theme } from '@/constants/theme';

type Props = {
  label: string;
  selected: boolean;
  onPress: () => void;
};

export function FeedVariantTab({ label, selected, onPress }: Props) {
  return (
    <Pressable onPress={onPress} style={[styles.tab, selected && styles.tabSelected]}>
      <Text style={[styles.label, selected && styles.labelSelected]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  tab: {
    minHeight: 44,
    justifyContent: 'center',
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 100,
    borderWidth: 1,
    borderColor: theme.border,
    backgroundColor: theme.bg.card,
  },
  tabSelected: {
    borderColor: theme.accent.primary,
    backgroundColor: theme.bg.elevated,
  },
  label: {
    fontFamily: 'DMSans_500Medium',
    fontSize: 14,
    color: theme.text.secondary,
  },
  labelSelected: {
    color: theme.accent.primary,
  },
});
