import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { niceTop, type MonthPair } from '@/domain';

import { ScalePressable } from './Pressable';
import { Text } from './Text';
import { radius, space, useColors } from './theme';

const HEIGHT = 148;

export interface YearChartProps {
  months: readonly MonthPair[];
  /** Month picked at first, usually the current one. */
  initial: number;
  currentLabel: string;
  previousLabel: string;
  format: (value: number) => string;
  /** Shorter, for the scale beside the bars. */
  formatScale: (value: number) => string;
  testID?: string;
}

/**
 * This year's months as green bars with last year in grey beside them. One scale, starting at
 * zero. Tapping a month reads out both values, because a bar alone cannot be read exactly.
 */
export function YearChart({ months, initial, currentLabel, previousLabel, format, formatScale, testID }: YearChartProps) {
  const colors = useColors();
  const [picked, setPicked] = useState(initial);
  const top = niceTop(Math.max(...months.flatMap((month) => [month.current, month.previous])));
  const hasPrevious = months.some((month) => month.previous > 0);
  const height = (value: number) => (value <= 0 ? 0 : Math.max(2, (value / top) * HEIGHT));
  const month = months[picked];

  return (
    <View style={styles.root} testID={testID}>
      <View style={styles.readout} accessibilityLiveRegion="polite">
        <Text variant="bodyStrong" style={styles.readoutMonth}>
          {month.label}
        </Text>
        <Key color={colors.chart} label={currentLabel} value={format(month.current)} />
        {hasPrevious ? <Key color={colors.chartPast} label={previousLabel} value={format(month.previous)} /> : null}
      </View>
      <View style={styles.plot}>
        <View style={styles.scale}>
          <Text variant="small" color="textMuted" tabular>
            {formatScale(top)}
          </Text>
          <Text variant="small" color="textMuted" tabular>
            {formatScale(top / 2)}
          </Text>
          <Text variant="small" color="textMuted" tabular>
            0
          </Text>
        </View>
        <View style={styles.flex}>
          <View style={styles.area}>
            {[0, 0.5, 1].map((at) => (
              <View key={at} style={[styles.grid, { top: at * HEIGHT, backgroundColor: at === 1 ? colors.outline : colors.hairline }]} />
            ))}
            <View style={styles.columns}>
              {months.map((entry, index) => (
                <ScalePressable
                  key={entry.label}
                  onPress={() => setPicked(index)}
                  feedback="select"
                  pressedScale={1}
                  accessibilityRole="button"
                  accessibilityState={{ selected: index === picked }}
                  accessibilityLabel={`${entry.label}: ${format(entry.current)}${hasPrevious ? `, ${format(entry.previous)} the year before` : ''}`}
                  containerStyle={styles.flex}
                  style={[styles.column, index === picked && { backgroundColor: colors.surfaceStrong }]}>
                  {hasPrevious ? <View style={[styles.bar, { height: height(entry.previous), backgroundColor: colors.chartPast }]} /> : null}
                  <View style={[styles.bar, { height: height(entry.current), backgroundColor: colors.chart }]} />
                </ScalePressable>
              ))}
            </View>
          </View>
          <View style={styles.names} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
            {months.map((entry, index) => (
              <Text key={entry.label} variant={index === picked ? 'smallStrong' : 'small'} color={index === picked ? 'text' : 'textMuted'} align="center" style={styles.flex}>
                {entry.label[0]}
              </Text>
            ))}
          </View>
        </View>
      </View>
    </View>
  );
}

function Key({ color, label, value }: { color: string; label: string; value: string }) {
  return (
    <View style={styles.key}>
      <View style={[styles.swatch, { backgroundColor: color }]} />
      <View>
        <Text variant="smallStrong" tabular>
          {value}
        </Text>
        <Text variant="small" color="textMuted">
          {label}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: space.sm },
  readout: { flexDirection: 'row', alignItems: 'flex-start', gap: space.md, minHeight: 42 },
  readoutMonth: { width: 34 },
  key: { flexDirection: 'row', gap: 6, flexShrink: 1 },
  swatch: { width: 10, height: 10, borderRadius: radius.cut, marginTop: 5 },
  plot: { flexDirection: 'row', gap: space.xs },
  // Lifted by half a line, so each number sits on its own grid line.
  scale: { height: HEIGHT + 20, marginTop: -10, justifyContent: 'space-between', alignItems: 'flex-end' },
  flex: { flex: 1 },
  area: { height: HEIGHT },
  grid: { position: 'absolute', left: 0, right: 0, height: 1 },
  columns: { flexDirection: 'row', height: HEIGHT },
  column: { height: HEIGHT, flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'center', gap: 2 },
  bar: { flex: 1, maxWidth: 9, borderTopLeftRadius: radius.cut, borderTopRightRadius: radius.cut },
  names: { flexDirection: 'row', marginTop: space.xxs },
});
