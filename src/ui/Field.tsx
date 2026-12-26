import { useState, type ReactNode } from 'react';
import { Platform, StyleSheet, TextInput, View, type TextInputProps, type TextStyle } from 'react-native';

import { Text } from './Text';
import { BUTTON_HEIGHT, font, radius, space, type, useColors } from './theme';

// The box already shows focus with its border; this hides the browser's own ring in the web preview.
const WEB_NO_OUTLINE = Platform.OS === 'web' ? ({ outlineStyle: 'none' } as unknown as TextStyle) : null;

export interface FieldProps extends Omit<TextInputProps, 'style'> {
  label: string;
  error?: string | null;
  helper?: string;
  prefix?: string;
  suffix?: string;
  right?: ReactNode;
  /** Oversized numerals, for the one figure a page is about (distance, total). */
  large?: boolean;
}

/** Text field with a persistent label above it, so the label never disappears while typing. */
export function Field({ label, error, helper, prefix, suffix, right, large, onFocus, onBlur, onChangeText, maxLength, multiline, ...rest }: FieldProps) {
  const colors = useColors();
  const [focused, setFocused] = useState(false);
  const borderColor = error ? colors.danger : focused ? colors.text : colors.inputEdge;

  return (
    <View style={styles.wrap}>
      <Text variant="smallStrong">{label}</Text>
      <View
        style={[
          styles.box,
          { borderColor, backgroundColor: colors.inputFill },
          large ? styles.large : null,
          multiline ? styles.multiline : null,
        ]}>
        {prefix ? (
          <Text variant={large ? 'headline' : 'body'} color="textMuted" style={styles.affix}>
            {prefix}
          </Text>
        ) : null}
        <TextInput
          accessibilityLabel={label}
          multiline={multiline}
          // Limited here, not with the native maxLength: on Android that left typed text invisible.
          onChangeText={(text) => onChangeText?.(maxLength === undefined ? text : text.slice(0, maxLength))}
          placeholderTextColor={colors.textFaint}
          selectionColor={colors.amber}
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
          <Text variant={large ? 'headline' : 'body'} color="textMuted" style={styles.affix}>
            {suffix}
          </Text>
        ) : null}
        {right}
      </View>
      {error ? (
        <Text variant="smallStrong" color="danger" accessibilityLiveRegion="polite">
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
  wrap: { gap: 6 },
  box: {
    minHeight: BUTTON_HEIGHT,
    borderRadius: radius.cut,
    borderWidth: 2,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: space.sm,
    gap: space.xs,
  },
  large: { minHeight: 84, paddingHorizontal: space.md },
  multiline: { alignItems: 'flex-start', paddingVertical: space.xs },
  input: { flex: 1, paddingVertical: space.xs, minWidth: 0 },
  inputLarge: { fontFamily: font.heavy, fontSize: 48, letterSpacing: -1.2, paddingVertical: 0 },
  inputMultiline: { minHeight: 64, textAlignVertical: 'top' },
  affix: { flexShrink: 0 },
});
