import { MaterialCommunityIcons } from '@expo/vector-icons';
import { memo, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import type { IconName } from './Button';
import { ScalePressable } from './Pressable';
import { Text } from './Text';
import { radius, space, TOUCH, useColors } from './theme';

export interface ListRowProps {
  title: string;
  subtitle?: string;
  icon?: IconName;
  /** paint: yellow tile. neutral: grey tile. */
  iconTone?: 'paint' | 'neutral';
  /** Replaces the icon tile, e.g. a receipt thumbnail. */
  leading?: ReactNode;
  value?: string;
  valueCaption?: string;
  badge?: string;
  onPress?: () => void;
  chevron?: boolean;
  /** Lets a subtitle that is a sentence run over several lines. */
  wrap?: boolean;
  testID?: string;
}

/** Width taken by the icon tile and its gap; dividers are inset by this much. */
export const ROW_INSET = space.md + 44 + space.sm;

export const ListRow = memo(function ListRow({
  title,
  subtitle,
  icon,
  iconTone = 'paint',
  leading,
  value,
  valueCaption,
  badge,
  onPress,
  chevron,
  wrap,
  testID,
}: ListRowProps) {
  const colors = useColors();
  const tone = iconTone === 'paint' ? { bg: colors.primary, fg: colors.onPrimary } : { bg: colors.surfaceStrong, fg: colors.text };

  const body = (
    <View style={styles.row}>
      {leading ??
        (icon ? (
          <View style={[styles.tile, { backgroundColor: tone.bg }]}>
            <MaterialCommunityIcons name={icon} size={22} color={tone.fg} />
          </View>
        ) : null)}
      <View style={styles.text}>
        <View style={styles.titleLine}>
          <Text variant="bodyStrong" numberOfLines={1} style={styles.shrink}>
            {title}
          </Text>
          {badge ? (
            <View style={[styles.badge, { backgroundColor: colors.amber }]}>
              <Text variant="label" color="onPrimary">
                {badge}
              </Text>
            </View>
          ) : null}
        </View>
        {subtitle ? (
          <Text variant="small" color="textMuted" numberOfLines={wrap ? undefined : 1}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {value ? (
        <View style={styles.value}>
          <Text variant="bodyStrong" tabular>
            {value}
          </Text>
          {valueCaption ? (
            <Text variant="smallStrong" color="moneyText" tabular>
              {valueCaption}
            </Text>
          ) : null}
        </View>
      ) : null}
      {chevron ? <MaterialCommunityIcons name="arrow-right" size={22} color={colors.text} /> : null}
    </View>
  );

  if (!onPress) return <View style={styles.pad}>{body}</View>;
  return (
    <ScalePressable
      onPress={onPress}
      pressedScale={0.985}
      accessibilityRole="button"
      accessibilityLabel={[title, subtitle, value, valueCaption, badge].filter(Boolean).join(', ')}
      testID={testID}
      style={styles.pad}>
      {body}
    </ScalePressable>
  );
});

const styles = StyleSheet.create({
  pad: { minHeight: TOUCH + 20, paddingVertical: space.sm, paddingHorizontal: space.md, justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  tile: { width: 44, height: 44, borderRadius: radius.cut, alignItems: 'center', justifyContent: 'center' },
  text: { flex: 1, minWidth: 0, gap: 1 },
  titleLine: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  shrink: { flexShrink: 1 },
  badge: { paddingHorizontal: 6, paddingVertical: 1, borderRadius: radius.cut },
  value: { alignItems: 'flex-end' },
});
