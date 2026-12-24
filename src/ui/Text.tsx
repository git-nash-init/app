import { Text as RNText, type TextProps as RNTextProps } from 'react-native';

import { type Colors, type TypeVariant, type, useColors } from './theme';

export interface TextProps extends RNTextProps {
  variant?: TypeVariant;
  color?: keyof Colors;
  align?: 'left' | 'center' | 'right';
  /** Aligns digits in columns; use for money and distances. */
  tabular?: boolean;
}

export function Text({ variant = 'body', color = 'text', align, tabular, style, ...rest }: TextProps) {
  const colors = useColors();
  return (
    <RNText
      style={[
        type[variant],
        { color: colors[color] },
        align ? { textAlign: align } : null,
        tabular ? { fontVariant: ['tabular-nums'] } : null,
        style,
      ]}
      {...rest}
    />
  );
}
