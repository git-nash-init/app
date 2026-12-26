import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, withSpring } from 'react-native-reanimated';

import { ScalePressable } from './Pressable';
import { Text } from './Text';
import { radius, space, useColors } from './theme';

export interface SegmentedProps<T extends string> {
  options: readonly { value: T; label: string; testID?: string }[];
  value: T;
  onChange: (value: T) => void;
  label?: string;
}

/** Two or three choices side by side; a block of road paint slides under the chosen one. */
export function Segmented<T extends string>({ options, value, onChange, label }: SegmentedProps<T>) {
  const colors = useColors();
  const [width, setWidth] = useState(0);
  const index = Math.max(0, options.findIndex((option) => option.value === value));
  const slot = width / options.length;
  const marker = useAnimatedStyle(() => ({
    transform: [{ translateX: withSpring(index * slot, { stiffness: 380, damping: 34, mass: 0.7 }) }],
  }));

  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={label}
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
      style={[styles.track, { backgroundColor: colors.surfaceStrong }]}>
      {width > 0 ? <Animated.View style={[styles.marker, { width: slot, backgroundColor: colors.primary }, marker]} /> : null}
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <ScalePressable
            key={option.value}
            onPress={() => onChange(option.value)}
            feedback="select"
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            accessibilityLabel={option.label}
            testID={option.testID}
            pressedScale={0.96}
            containerStyle={styles.flex}
            style={styles.segment}>
            <Text variant="smallStrong" numberOfLines={1} style={{ color: selected ? colors.onPrimary : colors.text }}>
              {option.label}
            </Text>
          </ScalePressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  track: { flexDirection: 'row', borderRadius: radius.cut, overflow: 'hidden' },
  marker: { position: 'absolute', top: 0, bottom: 0, left: 0 },
  flex: { flex: 1 },
  segment: { minHeight: 48, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.xs },
});
