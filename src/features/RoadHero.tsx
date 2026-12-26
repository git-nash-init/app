import { useIsFocused } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Path, SvgXml } from 'react-native-svg';

import { carBody, carWheel } from '@/art/generated';
import { Odometer, Sign, Text, space, useColors, useIsDark } from '@/ui';

const CAR_WIDTH = 132;
const CAR_UNIT = CAR_WIDTH / 300;
const CAR_HEIGHT = 145 * CAR_UNIT;
const WHEEL = 56 * CAR_UNIT;
const GROUND = 74;

export interface RoadProps {
  /** How far the car has come towards the next marker, 0 to 1. */
  progress: number;
  /** Text on the roadside marker at the end, e.g. "250 mi". */
  marker: string;
}

/** A strip of road with a car on it. Its wheels turn exactly as far as the car moves. */
export function Road({ progress, marker }: RoadProps) {
  const colors = useColors();
  const focused = useIsFocused();
  const [width, setWidth] = useState(0);
  const position = useSharedValue(-CAR_WIDTH - 20);
  const range = Math.max(0, width - CAR_WIDTH - 78);

  useEffect(() => {
    if (width === 0 || !focused) return;
    position.set(withTiming(12 + range * progress, { duration: 1500, easing: Easing.bezier(0.25, 0.6, 0.2, 1) }));
  }, [width, range, progress, focused, position]);

  const car = useAnimatedStyle(() => ({ transform: [{ translateX: position.get() }] }));
  const wheel = useAnimatedStyle(() => ({ transform: [{ rotate: `${position.get() / (27 * CAR_UNIT)}rad` }] }));

  return (
    <View onLayout={(event) => setWidth(event.nativeEvent.layout.width)}>
      <View style={[styles.road, { backgroundColor: colors.road }]}>
        <View style={styles.dashes}>
          {Array.from({ length: 9 }, (_, index) => (
            <View key={index} style={[styles.dash, { backgroundColor: colors.primary }]} />
          ))}
        </View>
      </View>
      <View style={styles.marker} accessible accessibilityLabel={`Next distance marker ${marker}`}>
        <View style={[styles.markerPlate, { backgroundColor: colors.primary }]}>
          <Text variant="label" color="onPrimary" align="center" tabular>
            {marker}
          </Text>
        </View>
        <View style={styles.markerPost} />
      </View>
      <Animated.View pointerEvents="none" style={[styles.car, car]}>
        <SvgXml xml={carBody} width={CAR_WIDTH} height={CAR_HEIGHT} />
        {[72, 232].map((x) => (
          <Animated.View key={x} style={[styles.wheel, { left: (x - 28) * CAR_UNIT }, wheel]}>
            <SvgXml xml={carWheel} width={WHEEL} height={WHEEL} />
          </Animated.View>
        ))}
      </Animated.View>
    </View>
  );
}

export interface RoadHeroProps extends RoadProps {
  /** Formatted savings, shown on the overhead sign. */
  amount: string;
  caption: string;
}

/**
 * The dashboard's road: savings on the overhead sign, and a car that drives as far along
 * the road as the distance logged so far has brought you towards the next marker.
 */
export function RoadHero({ amount, caption, progress, marker }: RoadHeroProps) {
  const colors = useColors();
  const dark = useIsDark();
  const insets = useSafeAreaInsets();

  return (
    <View style={{ paddingTop: insets.top + space.sm, backgroundColor: colors.sky }}>
      <View style={styles.scenery} pointerEvents="none">
        <Svg width="100%" height="100%" viewBox="0 0 400 200" preserveAspectRatio="xMidYMax slice">
          <Circle cx={316} cy={92} r={50} fill={colors.sun} />
          {dark ? <Circle cx={336} cy={78} r={44} fill={colors.sky} /> : null}
          <Path d="M0 150 L48 104 L92 134 L150 92 L206 142 L262 112 L318 146 L362 116 L400 138 V200 H0 Z" fill={colors.hillFar} />
          <Path d="M0 172 Q90 138 190 164 T400 156 V200 H0 Z" fill={colors.hillNear} />
        </Svg>
      </View>

      <View style={styles.signColumn}>
        <Sign style={styles.sign} accessible accessibilityRole="summary" accessibilityLabel={`Estimated tax savings ${amount}. ${caption}`}>
          <Text variant="bodyStrong" color="onMoney">
            Estimated tax savings
          </Text>
          <Odometer value={amount} size={50} color={colors.onMoney} testID="hero-savings" />
          <Text variant="small" color="onMoney">
            {caption}
          </Text>
        </Sign>
        <View style={styles.posts}>
          <View style={styles.post} />
          <View style={styles.post} />
        </View>
      </View>

      <Road progress={progress} marker={marker} />
    </View>
  );
}

const styles = StyleSheet.create({
  scenery: { position: 'absolute', left: 0, right: 0, bottom: GROUND - 14, height: 230 },
  signColumn: { width: '100%', maxWidth: 480, alignSelf: 'center', paddingHorizontal: space.md },
  sign: { paddingVertical: space.sm },
  posts: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: space.huge },
  post: { width: 9, height: 66, backgroundColor: '#8C8C86' },
  road: { height: GROUND, justifyContent: 'center', overflow: 'hidden' },
  dashes: { flexDirection: 'row', justifyContent: 'space-between', marginTop: space.lg, marginHorizontal: -12 },
  dash: { width: 30, height: 5 },
  marker: { position: 'absolute', right: space.md, bottom: GROUND - 10, alignItems: 'center' },
  markerPlate: { minWidth: 46, paddingHorizontal: 6, paddingVertical: 5, borderRadius: 3 },
  markerPost: { width: 5, height: 34, backgroundColor: '#8C8C86' },
  car: { position: 'absolute', left: 0, bottom: GROUND - 32, width: CAR_WIDTH, height: CAR_HEIGHT },
  wheel: { position: 'absolute', top: (113 - 28) * CAR_UNIT, width: WHEEL, height: WHEEL },
});
