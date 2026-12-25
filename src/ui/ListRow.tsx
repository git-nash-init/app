import { MaterialCommunityIcons } from '@expo/vector-icons';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import type { IconName } from './Button';
import { ScalePressable } from './Pressable';
import { Text } from './Text';
import { radius, space, TOUCH, useColors } from './theme';

export interface ListRowProps {
  title: string;
  subtitle?: string;
  icon?: IconName;
  /** accent: indigo-tinted bubble. neutral: grey glass. danger: rose. */
  iconTone?: 'accent' | 'neutral' | 'danger';
  /** Replaces the icon bubble, e.g. a receipt thumbnail. */
  leading?: ReactNode;
  value?: string;
  valueCaption?: string;
  badge?: string;
  onPress?: () => void;
  chevron?: boolean;
  testID?: string;
}

/** Width taken by the icon bubble and its gap; dividers are inset by this much. */
export const ROW_INSET = space.md + 40 + space.sm;

export function ListRow({
  title,
  subtitle,
  icon,
  iconTone = 'accent',
  leading,
  value,
  valueCaption,
  badge,
  onPress,
  chevron,
  testID,
}: ListRowProps) {
  const colors = useColors();
  const tone = {
    accent: { bg: colors.selectedFill, edge: colors.selectedEdge, fg: colors.accent },
    neutral: { bg: colors.ghostFill, edge: colors.ghostEdge, fg: colors.textMuted },
    danger: { bg: colors.dangerFill, edge: colors.dangerEdge, fg: colors.danger },
  }[iconTone];

  const body = (
    <View style={styles.row}>
      {leading ??
        (icon ? (
          <View style={[styles.bubble, { backgroundColor: tone.bg, borderColor: tone.edge }]}>
            <MaterialCommunityIcons name={icon} size={20} color={tone.fg} />
          </View>
        ) : null)}
      <View style={styles.text}>
        <View style={styles.titleLine}>
          <Text variant="bodyStrong" numberOfLines={1} style={styles.shrink}>
            {title}
          </Text>
          {badge ? (
            <View style={[styles.badge, { backgroundColor: colors.selectedFill, borderColor: colors.selectedEdge }]}>
              <Text variant="legal" color="accent">
                {badge}
              </Text>
            </View>
          ) : null}
        </View>
        {subtitle ? (
          <Text variant="small" color="textMuted" numberOfLines={1}>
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
            <Text variant="small" color="textMuted" tabular>
              {valueCaption}
            </Text>
          ) : null}
        </View>
      ) : null}
      {chevron ? <MaterialCommunityIcons name="chevron-right" size={22} color={colors.textFaint} /> : null}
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
}

const styles = StyleSheet.create({
  pad: { minHeight: TOUCH + 16, paddingVertical: space.sm, paddingHorizontal: space.md, justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  bubble: { width: 40, height: 40, borderRadius: 20, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  text: { flex: 1, minWidth: 0, gap: 2 },
  titleLine: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  shrink: { flexShrink: 1 },
  badge: { paddingHorizontal: space.xs, paddingVertical: 2, borderRadius: radius.pill, borderWidth: 1 },
  value: { alignItems: 'flex-end' },
});
