import { useEffect, useMemo } from 'react';
import { StyleSheet, Text as RNText, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';

import { font } from './theme';

const DIGITS = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'];

function Drum({ digit, order, size, color }: { digit: number; order: number; size: number; color: string }) {
  const height = Math.round(size * 1.12);
  const position = useSharedValue(0);
  useEffect(() => {
    // Right-hand drums settle first, as they do in a car.
    position.set(withDelay(order * 45, withTiming(digit, { duration: 850, easing: Easing.bezier(0.2, 0.9, 0.25, 1) })));
  }, [digit, order, position]);
  const style = useAnimatedStyle(() => ({ transform: [{ translateY: -position.get() * height }] }));

  return (
    <View style={{ height, width: Math.round(size * 0.63), overflow: 'hidden' }}>
      <Animated.View style={style}>
        {DIGITS.map((label) => (
          <RNText key={label} allowFontScaling={false} style={[styles.digit, { height, lineHeight: height, fontSize: size, color }]}>
            {label}
          </RNText>
        ))}
      </Animated.View>
    </View>
  );
}

export interface OdometerProps {
  /** Already formatted, e.g. "$1,204.50". Digits roll; everything else stands still. */
  value: string;
  size?: number;
  color: string;
  testID?: string;
}

/** A number whose digits roll into place like a car's mileage counter. */
export function Odometer({ value, size = 48, color, testID }: OdometerProps) {
  const cells = useMemo(() => [...value], [value]);
  // Long amounts shrink instead of wrapping.
  const scaled = cells.length > 9 ? Math.max(24, Math.round((size * 9) / cells.length)) : size;
  return (
    <View accessible accessibilityLabel={value} accessibilityRole="text" testID={testID} style={styles.row}>
      {cells.map((cell, index) => {
        const fromRight = cells.length - 1 - index;
        return /\d/.test(cell) ? (
          <Drum key={`d${fromRight}`} digit={Number(cell)} order={fromRight} size={scaled} color={color} />
        ) : (
          <RNText
            key={`s${fromRight}`}
            allowFontScaling={false}
            style={[styles.digit, { height: Math.round(scaled * 1.12), lineHeight: Math.round(scaled * 1.12), fontSize: scaled, color }]}>
            {cell}
          </RNText>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  digit: { fontFamily: font.heavy, letterSpacing: -1, textAlign: 'center', includeFontPadding: false },
});
