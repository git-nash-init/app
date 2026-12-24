import { StyleSheet, View, type ViewProps } from 'react-native';

import { radius, space, useColors } from './theme';

export interface CardProps extends ViewProps {
  padded?: boolean;
  tone?: 'surface' | 'variant' | 'primary' | 'tertiary';
}

export function Card({ padded = true, tone = 'surface', style, ...rest }: CardProps) {
  const colors = useColors();
  const background = {
    surface: colors.surface,
    variant: colors.surfaceVariant,
    primary: colors.primaryContainer,
    tertiary: colors.tertiaryContainer,
  }[tone];
  return (
    <View
      style={[
        styles.card,
        { backgroundColor: background, borderColor: tone === 'surface' ? colors.outline : 'transparent' },
        padded ? styles.padded : null,
        style,
      ]}
      {...rest}
    />
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth * 2, overflow: 'hidden' },
  padded: { padding: space.lg },
});
