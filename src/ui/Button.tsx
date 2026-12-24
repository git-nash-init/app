import { MaterialCommunityIcons } from '@expo/vector-icons';
import type { ComponentProps } from 'react';
import { ActivityIndicator, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { ScalePressable } from './Pressable';
import { Text } from './Text';
import { radius, space, TOUCH, useColors } from './theme';

export type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];
export type ButtonVariant = 'filled' | 'tonal' | 'outlined' | 'text' | 'danger';

export interface ButtonProps {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  icon?: IconName;
  loading?: boolean;
  disabled?: boolean;
  /** Stretch to the container width (default) or hug the label. */
  block?: boolean;
  compact?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
  accessibilityHint?: string;
}

export function Button({
  label,
  onPress,
  variant = 'filled',
  icon,
  loading = false,
  disabled = false,
  block = true,
  compact = false,
  style,
  testID,
  accessibilityHint,
}: ButtonProps) {
  const colors = useColors();
  const palette: Record<ButtonVariant, { bg: string; fg: string; border?: string }> = {
    filled: { bg: colors.primary, fg: colors.onPrimary },
    tonal: { bg: colors.primaryContainer, fg: colors.onPrimaryContainer },
    outlined: { bg: 'transparent', fg: colors.primary, border: colors.outlineStrong },
    text: { bg: 'transparent', fg: colors.primary },
    danger: { bg: colors.dangerContainer, fg: colors.danger },
  };
  const { bg, fg, border } = palette[variant];

  return (
    <ScalePressable
      onPress={onPress}
      disabled={disabled || loading}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: disabled || loading, busy: loading }}
      testID={testID}
      style={[
        styles.base,
        compact ? styles.compact : null,
        { backgroundColor: bg, borderColor: border ?? 'transparent', alignSelf: block ? 'stretch' : 'flex-start' },
        style,
      ]}>
      <View style={styles.content}>
        {loading ? (
          <ActivityIndicator size="small" color={fg} />
        ) : icon ? (
          <MaterialCommunityIcons name={icon} size={20} color={fg} />
        ) : null}
        <Text variant="bodyStrong" style={{ color: fg }} numberOfLines={1}>
          {label}
        </Text>
      </View>
    </ScalePressable>
  );
}

export interface IconButtonProps {
  icon: IconName;
  onPress: () => void;
  label: string;
  color?: string;
  disabled?: boolean;
  testID?: string;
}

export function IconButton({ icon, onPress, label, color, disabled, testID }: IconButtonProps) {
  const colors = useColors();
  return (
    <ScalePressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={4}
      pressedScale={0.9}
      testID={testID}
      style={styles.iconButton}>
      <MaterialCommunityIcons name={icon} size={24} color={color ?? colors.text} />
    </ScalePressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: TOUCH + 4,
    borderRadius: radius.lg,
    borderWidth: 1,
    paddingHorizontal: space.xl,
    justifyContent: 'center',
  },
  compact: { minHeight: TOUCH, paddingHorizontal: space.lg, borderRadius: radius.md },
  content: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.sm },
  iconButton: { width: TOUCH, height: TOUCH, borderRadius: TOUCH / 2, alignItems: 'center', justifyContent: 'center' },
});
