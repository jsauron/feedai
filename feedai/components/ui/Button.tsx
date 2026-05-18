import * as Haptics from 'expo-haptics';
import { Pressable, StyleSheet, Text, type PressableProps, type TextStyle, type ViewStyle } from 'react-native';

import { radii, shadowAccent, theme } from '@/constants/theme';

type Props = PressableProps & {
  title: string;
  variant?: 'primary' | 'ghost';
  textStyle?: TextStyle;
};

export function Button({
  title,
  variant = 'primary',
  disabled,
  onPress,
  style,
  textStyle,
  ...rest
}: Props) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ disabled: Boolean(disabled) }}
      disabled={disabled}
      style={({ pressed }) => [
        styles.base,
        variant === 'primary' && styles.primary,
        variant === 'ghost' && styles.ghost,
        variant === 'primary' && !disabled && shadowAccent,
        pressed && !disabled && styles.pressed,
        disabled && styles.disabled,
        style as ViewStyle,
      ]}
      onPress={(e) => {
        if (disabled) return;
        void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        onPress?.(e);
      }}
      {...rest}>
      <Text
        style={[styles.label, variant === 'ghost' && styles.labelGhost, textStyle]}
        numberOfLines={2}
        adjustsFontSizeToFit
        minimumFontScale={0.86}>
        {title}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: 52,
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
  disabled: {
    opacity: 0.45,
  },
  label: {
    color: theme.bg.primary,
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 16,
    lineHeight: 20,
    textAlign: 'center',
    flexShrink: 1,
    maxWidth: '100%',
  },
  labelGhost: {
    color: theme.text.primary,
  },
});
