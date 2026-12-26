import { MaterialCommunityIcons } from '@expo/vector-icons';
import type { ComponentProps } from 'react';
import { ActivityIndicator, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';

import { ScalePressable } from './Pressable';
import { Text } from './Text';
import { BUTTON_HEIGHT, radius, space, TOUCH, useColors, type Colors } from './theme';

export type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];

/**
 * filled: road-paint yellow, the one main action on a screen. dark: asphalt, the second
 * strongest. outlined: a quiet alternative. text: the quietest. danger: delete.
 */
export type ButtonVariant = 'filled' | 'dark' | 'outlined' | 'text' | 'danger';

function look(variant: ButtonVariant, colors: Colors): { bg: string; edge: string; fg: string } {
  switch (variant) {
    case 'filled':
      return { bg: colors.primary, edge: colors.primary, fg: colors.onPrimary };
    case 'dark':
      return { bg: colors.ink, edge: colors.ink, fg: colors.onInk };
    case 'outlined':
      return { bg: 'transparent', edge: colors.outline, fg: colors.text };
    case 'text':
      return { bg: 'transparent', edge: 'transparent', fg: colors.text };
    case 'danger':
      return { bg: 'transparent', edge: colors.danger, fg: colors.danger };
  }
}

export interface ButtonProps {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  icon?: IconName;
  /** Icon after the label, e.g. an arrow on "Continue". */
  trailingIcon?: IconName;
  loading?: boolean;
  disabled?: boolean;
  /** Stretch to the container width (default) or hug the label. */
  block?: boolean;
  compact?: boolean;
  /** Label and icon colour, for a text button on a painted background. */
  color?: string;
  style?: StyleProp<ViewStyle>;
  testID?: string;
  accessibilityHint?: string;
}

export function Button({
  label,
  onPress,
  variant = 'filled',
  color,
  icon,
  trailingIcon,
  loading = false,
  disabled = false,
  block = true,
  compact = false,
  style,
  testID,
  accessibilityHint,
}: ButtonProps) {
  const colors = useColors();
  const { bg, edge, fg: defaultFg } = look(variant, colors);
  const fg = color ?? defaultFg;

  return (
    <ScalePressable
      onPress={onPress}
      disabled={disabled || loading}
      hitSlop={compact ? { top: 6, bottom: 6 } : undefined}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: disabled || loading, busy: loading }}
      testID={testID}
      containerStyle={[{ alignSelf: block ? 'stretch' : 'flex-start' }, style]}
      style={[styles.base, compact ? styles.compact : null, { backgroundColor: bg, borderColor: edge }]}>
      {loading ? (
        <ActivityIndicator size="small" color={fg} />
      ) : icon ? (
        <MaterialCommunityIcons name={icon} size={compact ? 18 : 22} color={fg} />
      ) : null}
      <Text variant={compact ? 'smallStrong' : 'bodyStrong'} style={[styles.label, { color: fg }]} numberOfLines={1}>
        {label}
      </Text>
      {trailingIcon && !loading ? <MaterialCommunityIcons name={trailingIcon} size={compact ? 18 : 22} color={fg} /> : null}
    </ScalePressable>
  );
}

export interface IconButtonProps {
  icon: IconName;
  onPress: () => void;
  label: string;
  /** plain: no box. dark: on an asphalt square, readable over artwork. */
  tone?: 'plain' | 'dark' | 'surface';
  disabled?: boolean;
  testID?: string;
}

export function IconButton({ icon, onPress, label, disabled, testID, tone = 'plain' }: IconButtonProps) {
  const colors = useColors();
  const bg = tone === 'dark' ? colors.ink : tone === 'surface' ? colors.surfaceStrong : 'transparent';
  return (
    <ScalePressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: Boolean(disabled) }}
      pressedScale={0.88}
      testID={testID}
      style={[styles.icon, { backgroundColor: bg }]}>
      <MaterialCommunityIcons name={icon} size={24} color={tone === 'dark' ? colors.onInk : colors.text} />
    </ScalePressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: BUTTON_HEIGHT,
    paddingHorizontal: space.lg,
    borderRadius: radius.cut,
    borderWidth: 2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.xs,
  },
  compact: { minHeight: 38, paddingHorizontal: space.sm },
  label: { flexShrink: 1 },
  icon: { width: TOUCH, height: TOUCH, borderRadius: radius.cut, alignItems: 'center', justifyContent: 'center' },
});
