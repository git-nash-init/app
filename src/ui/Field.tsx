import { useState, type ReactNode } from 'react';
import { Platform, StyleSheet, TextInput, View, type TextInputProps, type TextStyle } from 'react-native';

import { Text } from './Text';
import { radius, space, TOUCH, type, useColors } from './theme';

// The box already shows focus with its border; this hides the browser's own ring in the web preview.
const WEB_NO_OUTLINE = Platform.OS === 'web' ? ({ outlineStyle: 'none' } as unknown as TextStyle) : null;

export interface FieldProps extends Omit<TextInputProps, 'style'> {
  label: string;
  error?: string | null;
  helper?: string;
  prefix?: string;
  suffix?: string;
  right?: ReactNode;
}

/** Outlined text field with a persistent label above it, so the label never disappears while typing. */
export function Field({ label, error, helper, prefix, suffix, right, onFocus, onBlur, multiline, ...rest }: FieldProps) {
  const colors = useColors();
  const [focused, setFocused] = useState(false);
  const borderColor = error ? colors.danger : focused ? colors.primary : colors.outlineStrong;

  return (
    <View style={styles.wrap}>
      <Text variant="smallStrong" color="textMuted">
        {label}
      </Text>
      <View
        style={[
          styles.box,
          { borderColor, backgroundColor: colors.surface, borderWidth: focused || error ? 2 : 1 },
          multiline ? styles.multiline : null,
        ]}>
        {prefix ? (
          <Text color="textMuted" style={styles.affix}>
            {prefix}
          </Text>
        ) : null}
        <TextInput
          accessibilityLabel={label}
          placeholderTextColor={colors.outlineStrong}
          selectionColor={colors.primary}
          multiline={multiline}
          onFocus={(event) => {
            setFocused(true);
            onFocus?.(event);
          }}
          onBlur={(event) => {
            setFocused(false);
            onBlur?.(event);
          }}
          style={[styles.input, type.body, { color: colors.text }, multiline ? styles.inputMultiline : null, WEB_NO_OUTLINE]}
          {...rest}
        />
        {suffix ? (
          <Text color="textMuted" style={styles.affix}>
            {suffix}
          </Text>
        ) : null}
        {right}
      </View>
      {error ? (
        <Text variant="small" color="danger" accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : helper ? (
        <Text variant="small" color="textMuted">
          {helper}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: space.xs + 2 },
  box: {
    minHeight: TOUCH + 4,
    borderRadius: radius.md,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: space.md + 2,
    gap: space.sm,
  },
  multiline: { alignItems: 'flex-start', paddingVertical: space.sm },
  input: { flex: 1, paddingVertical: space.sm, minWidth: 0 },
  inputMultiline: { minHeight: 72, textAlignVertical: 'top' },
  affix: { flexShrink: 0 },
});
