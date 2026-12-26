import { StyleSheet, View, type ViewProps } from 'react-native';

import { radius, space, useColors, type Colors } from './theme';

export type SignTone = 'guide' | 'warning' | 'plain';

/** The colour pair for text and icons that sit on a sign. */
export function signInk(tone: SignTone, colors: Colors): string {
  return tone === 'guide' ? colors.onMoney : tone === 'warning' ? colors.onPrimary : '#000000';
}

/**
 * A highway sign: solid panel, rounded corners and the inset border every real one has.
 * guide (green) carries money saved, warning (yellow) carries rates and notices.
 */
export function Sign({ tone = 'guide', style, children, ...rest }: ViewProps & { tone?: SignTone }) {
  const colors = useColors();
  const backgroundColor = tone === 'guide' ? colors.money : tone === 'warning' ? colors.primary : '#FFFFFF';
  return (
    <View style={[styles.sign, { backgroundColor }]} {...rest}>
      <View style={[styles.inset, { borderColor: signInk(tone, colors) }, style]}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  sign: { borderRadius: radius.sign, padding: 5 },
  inset: { borderRadius: radius.sign - 4, borderWidth: 2, padding: space.md },
});
