import { MaterialCommunityIcons } from '@expo/vector-icons';
import type { ComponentProps } from 'react';
import { ActivityIndicator, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { Glass, type GlassTone } from './Glass';
import { ScalePressable } from './Pressable';
import { Text } from './Text';
import { BUTTON_HEIGHT, space, TOUCH, useColors } from './theme';

export type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];

/**
 * filled: the one indigo action on a page. tonal and outlined: quieter glass.
 * text: the quietest, for "Skip" and "Not now". danger: delete actions.
 */
export type ButtonVariant = 'filled' | 'tonal' | 'outlined' | 'text' | 'danger';

const TONE: Record<ButtonVariant, GlassTone> = {
  filled: 'primary',
  tonal: 'glass',
  outlined: 'ghost',
  text: 'ghost',
  danger: 'danger',
};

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
  style?: StyleProp<ViewStyle>;
  testID?: string;
  accessibilityHint?: string;
}

export function Button({
  label,
  onPress,
  variant = 'filled',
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
  const fg =
    variant === 'filled' ? colors.onPrimary : variant === 'danger' ? colors.danger : variant === 'text' ? colors.accent : colors.text;

  return (
    <ScalePressable
      onPress={onPress}
      disabled={disabled || loading}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: disabled || loading, busy: loading }}
      testID={testID}
      style={[{ alignSelf: block ? 'stretch' : 'flex-start' }, style]}>
      <Glass tone={TONE[variant]} style={[styles.base, compact ? styles.compact : null]}>
        <View style={styles.content}>
          {loading ? (
            <ActivityIndicator size="small" color={fg} />
          ) : icon ? (
            <MaterialCommunityIcons name={icon} size={20} color={fg} />
          ) : null}
          <Text variant={compact ? 'smallStrong' : 'bodyStrong'} style={{ color: fg }} numberOfLines={1}>
            {label}
          </Text>
          {trailingIcon && !loading ? <MaterialCommunityIcons name={trailingIcon} size={20} color={fg} /> : null}
        </View>
      </Glass>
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
  tone?: GlassTone;
}

/** Round glass button. The 44dp disc sits in a 48dp touch target. */
export function IconButton({ icon, onPress, label, color, disabled, testID, tone = 'ghost' }: IconButtonProps) {
  const colors = useColors();
  return (
    <ScalePressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: Boolean(disabled) }}
      hitSlop={4}
      pressedScale={0.9}
      testID={testID}
      style={styles.iconHit}>
      <Glass tone={tone} style={styles.iconDisc}>
        <MaterialCommunityIcons name={icon} size={22} color={color ?? (tone === 'bar' ? colors.onBar : colors.text)} />
      </Glass>
    </ScalePressable>
  );
}

const styles = StyleSheet.create({
  base: { minHeight: BUTTON_HEIGHT, paddingHorizontal: space.xl, justifyContent: 'center' },
  compact: { minHeight: 40, paddingHorizontal: space.md },
  content: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.xs },
  iconHit: { width: TOUCH, height: TOUCH, alignItems: 'center', justifyContent: 'center' },
  iconDisc: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
});
