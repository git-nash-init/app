import { StyleSheet, View, type ViewProps } from 'react-native';

import { radius, space, useColors } from './theme';

export interface CardProps extends ViewProps {
  padded?: boolean;
  /** surface: default. ink: asphalt panel. warning: yellow, for things that need a look. danger: error notes. */
  tone?: 'surface' | 'ink' | 'warning' | 'danger';
}

/** Flat colour block. Blocks separate by fill alone: no shadow, no border. */
export function Card({ padded = true, tone = 'surface', style, ...rest }: CardProps) {
  const colors = useColors();
  const backgroundColor = { surface: colors.surface, ink: colors.ink, warning: colors.primary, danger: colors.dangerFill }[tone];
  return <View style={[styles.card, { backgroundColor }, padded ? styles.padded : null, style]} {...rest} />;
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.cut, overflow: 'hidden' },
  padded: { padding: space.md },
});
