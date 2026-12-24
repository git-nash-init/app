import { StyleSheet, View } from 'react-native';

import { ScalePressable } from './Pressable';
import { Text } from './Text';
import { radius, space, TOUCH, useColors } from './theme';

export interface SegmentedProps<T extends string> {
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  label?: string;
}

export function Segmented<T extends string>({ options, value, onChange, label }: SegmentedProps<T>) {
  const colors = useColors();
  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={label}
      style={[styles.track, { backgroundColor: colors.surfaceVariant }]}>
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <ScalePressable
            key={option.value}
            onPress={() => onChange(option.value)}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            accessibilityLabel={option.label}
            pressedScale={0.98}
            style={[
              styles.segment,
              selected ? { backgroundColor: colors.surface, borderColor: colors.outline } : null,
            ]}>
            <Text variant="smallStrong" color={selected ? 'text' : 'textMuted'} numberOfLines={1}>
              {option.label}
            </Text>
          </ScalePressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  track: { flexDirection: 'row', borderRadius: radius.md, padding: space.xs, gap: space.xs },
  segment: {
    flex: 1,
    minHeight: TOUCH - 8,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: space.sm,
  },
});
