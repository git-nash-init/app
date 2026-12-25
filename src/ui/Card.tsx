import { StyleSheet, View, type ViewProps } from 'react-native';

import { radius, space, useColors } from './theme';

export interface CardProps extends ViewProps {
  padded?: boolean;
  /** surface: default card. raised: one step lighter. tint: indigo wash for the highlighted card. danger: error notes. */
  tone?: 'surface' | 'raised' | 'tint' | 'danger';
}

/** Cards separate from the canvas by fill, not by shadow (DESIGN.md "Elevation"). */
export function Card({ padded = true, tone = 'surface', style, ...rest }: CardProps) {
  const colors = useColors();
  const look = {
    surface: { backgroundColor: colors.card, borderColor: colors.ghostEdge },
    raised: { backgroundColor: colors.cardRaised, borderColor: colors.ghostEdge },
    tint: { backgroundColor: colors.selectedFill, borderColor: colors.selectedEdge },
    danger: { backgroundColor: colors.dangerFill, borderColor: colors.dangerEdge },
  }[tone];
  return <View style={[styles.card, look, padded ? styles.padded : null, style]} {...rest} />;
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.lg, borderWidth: 1, overflow: 'hidden' },
  padded: { padding: space.lg },
});
