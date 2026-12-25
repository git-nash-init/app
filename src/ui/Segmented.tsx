import { StyleSheet, View } from 'react-native';

import { Glass } from './Glass';
import { ScalePressable } from './Pressable';
import { Text } from './Text';
import { space, useColors } from './theme';

export interface SegmentedProps<T extends string> {
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  label?: string;
}

/** Two or three choices in one glass capsule; the chosen one is a brighter pill inside it. */
export function Segmented<T extends string>({ options, value, onChange, label }: SegmentedProps<T>) {
  const colors = useColors();
  return (
    <Glass tone="ghost" accessibilityRole="radiogroup" accessibilityLabel={label} style={styles.track}>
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
            containerStyle={styles.flex}>
            {selected ? (
              <Glass tone="selected" style={styles.segment}>
                <Text variant="smallStrong" numberOfLines={1}>
                  {option.label}
                </Text>
              </Glass>
            ) : (
              <View style={[styles.segment, styles.idle]}>
                <Text variant="small" numberOfLines={1} style={{ color: colors.textMuted }}>
                  {option.label}
                </Text>
              </View>
            )}
          </ScalePressable>
        );
      })}
    </Glass>
  );
}

const styles = StyleSheet.create({
  track: { flexDirection: 'row', padding: 4, gap: 4 },
  flex: { flex: 1 },
  segment: { minHeight: 40, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.xs },
  // Same box as the glass pill (which has a 1dp edge), so labels do not shift when selected.
  idle: { borderWidth: 1, borderColor: 'transparent' },
});
