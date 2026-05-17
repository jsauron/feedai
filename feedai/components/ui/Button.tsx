import * as Haptics from 'expo-haptics';
import { Pressable, StyleSheet, Text, type PressableProps, type TextStyle, type ViewStyle } from 'react-native';

import { radii, shadowAccent, theme } from '@/constants/theme';

type Props = PressableProps & {
  title: string;
  variant?: 'primary' | 'ghost';
  textStyle?: TextStyle;
};

export function Button({ title, variant = 'primary', onPress, style, textStyle, ...rest }: Props) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      style={({ pressed }) => [
        styles.base,
        variant === 'primary' && styles.primary,
        variant === 'ghost' && styles.ghost,
        variant === 'primary' && shadowAccent,
        pressed && styles.pressed,
        style as ViewStyle,
      ]}
      onPress={(e) => {
        void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        onPress?.(e);
      }}
      {...rest}>
      <Text style={[styles.label, variant === 'ghost' && styles.labelGhost, textStyle]}>{title}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    paddingVertical: 16,
    paddingHorizontal: 28,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primary: {
    backgroundColor: theme.accent.primary,
  },
  ghost: {
    backgroundColor: 'transparent',
    borderWidth: 1,
    borderColor: theme.border,
  },
  pressed: {
    opacity: 0.88,
  },
  label: {
    color: theme.bg.primary,
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 16,
    letterSpacing: 0.3,
  },
  labelGhost: {
    color: theme.text.primary,
  },
});
