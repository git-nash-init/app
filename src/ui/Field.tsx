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
  /** A person, shop or place. Autocorrect would change it, and on the iPhone it can lose letters while typing fast. */
  name?: boolean;
}

const AS_NAME = { autoCapitalize: 'words', autoCorrect: false, spellCheck: false } as const;

/** Text field with a persistent label above it, so the label never disappears while typing. */
export function Field({ label, error, helper, prefix, suffix, right, large, name, onFocus, onBlur, multiline, ...rest }: FieldProps) {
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
            large ? styles.inputLarge : styles.inputBody,
            { color: colors.text },
            multiline ? styles.inputMultiline : null,
            WEB_NO_OUTLINE,
          ]}
          {...(name ? AS_NAME : null)}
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
  // No lineHeight, and not type.body with it unset: React Native skips undefined style values when it
  // creates a view, and a line height on an Android input hides the text as it is typed.
  inputBody: { fontFamily: type.body.fontFamily, fontSize: type.body.fontSize },
  inputLarge: { fontFamily: font.heavy, fontSize: 48, letterSpacing: -1.2, paddingVertical: 0 },
  inputMultiline: { minHeight: 64, textAlignVertical: 'top' },
  affix: { flexShrink: 0 },
});
