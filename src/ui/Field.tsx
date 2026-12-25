import { useState, type ReactNode } from 'react';
import { Platform, StyleSheet, TextInput, View, type TextInputProps, type TextStyle } from 'react-native';

import { Text } from './Text';
import { BUTTON_HEIGHT, radius, space, type, useColors } from './theme';

// The box already shows focus with its border; this hides the browser's own ring in the web preview.
const WEB_NO_OUTLINE = Platform.OS === 'web' ? ({ outlineStyle: 'none' } as unknown as TextStyle) : null;

export interface FieldProps extends Omit<TextInputProps, 'style'> {
  label: string;
  error?: string | null;
  helper?: string;
  prefix?: string;
  suffix?: string;
  right?: ReactNode;
  /** Larger numerals, for the one figure a page is about (distance, total). */
  large?: boolean;
}

/** Capsule text field with a persistent label above it, so the label never disappears while typing. */
export function Field({ label, error, helper, prefix, suffix, right, large, onFocus, onBlur, multiline, ...rest }: FieldProps) {
  const colors = useColors();
  const [focused, setFocused] = useState(false);
  const borderColor = error ? colors.danger : focused ? colors.primary : colors.inputEdge;

  return (
    <View style={styles.wrap}>
      <Text variant="smallStrong" color="textMuted">
        {label}
      </Text>
      <View
        style={[
          styles.box,
          { borderColor, backgroundColor: colors.inputFill, borderWidth: focused || error ? 1.5 : 1 },
          large ? styles.large : null,
          multiline ? styles.multiline : null,
        ]}>
        {prefix ? (
          <Text variant={large ? 'title' : 'body'} color="textMuted" style={styles.affix}>
            {prefix}
          </Text>
        ) : null}
        <TextInput
          accessibilityLabel={label}
          placeholderTextColor={colors.textFaint}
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
          style={[
            styles.input,
            large ? styles.inputLarge : type.body,
            // lineHeight on a single-line Android input clips descenders, so it is left to the font.
            { color: colors.text, lineHeight: undefined },
            multiline ? styles.inputMultiline : null,
            WEB_NO_OUTLINE,
          ]}
          {...rest}
        />
        {suffix ? (
          <Text variant={large ? 'title' : 'body'} color="textMuted" style={styles.affix}>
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
  wrap: { gap: space.xs },
  box: {
    minHeight: BUTTON_HEIGHT,
    borderRadius: BUTTON_HEIGHT / 2,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: space.lg,
    gap: space.xs,
  },
  large: { minHeight: 68, borderRadius: 34, paddingHorizontal: space.xl },
  multiline: { alignItems: 'flex-start', paddingVertical: space.sm, borderRadius: radius.xl },
  input: { flex: 1, paddingVertical: space.xs, minWidth: 0 },
  inputLarge: { fontFamily: type.display.fontFamily, fontSize: 28 },
  inputMultiline: { minHeight: 76, textAlignVertical: 'top' },
  affix: { flexShrink: 0 },
});
