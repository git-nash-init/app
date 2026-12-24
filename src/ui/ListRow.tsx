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
  iconTone?: 'primary' | 'tertiary' | 'neutral';
  /** Replaces the icon bubble, e.g. a receipt thumbnail. */
  leading?: ReactNode;
  value?: string;
  valueCaption?: string;
  badge?: string;
  onPress?: () => void;
  chevron?: boolean;
  testID?: string;
}

export function ListRow({
  title,
  subtitle,
  icon,
  iconTone = 'primary',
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
    primary: { bg: colors.primaryContainer, fg: colors.onPrimaryContainer },
    tertiary: { bg: colors.tertiaryContainer, fg: colors.onTertiaryContainer },
    neutral: { bg: colors.surfaceVariant, fg: colors.textMuted },
  }[iconTone];

  const body = (
    <View style={styles.row}>
      {leading ??
        (icon ? (
          <View style={[styles.bubble, { backgroundColor: tone.bg }]}>
            <MaterialCommunityIcons name={icon} size={22} color={tone.fg} />
          </View>
        ) : null)}
      <View style={styles.text}>
        <View style={styles.titleLine}>
          <Text variant="bodyStrong" numberOfLines={1} style={styles.shrink}>
            {title}
          </Text>
          {badge ? (
            <View style={[styles.badge, { backgroundColor: colors.tertiaryContainer }]}>
              <Text variant="label" color="onTertiaryContainer">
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
      {chevron ? <MaterialCommunityIcons name="chevron-right" size={22} color={colors.outlineStrong} /> : null}
    </View>
  );

  if (!onPress) return <View style={styles.pad}>{body}</View>;
  return (
    <ScalePressable onPress={onPress} pressedScale={0.985} accessibilityRole="button" testID={testID} style={styles.pad}>
      {body}
    </ScalePressable>
  );
}

const styles = StyleSheet.create({
  pad: { minHeight: TOUCH + 16, paddingVertical: space.md, paddingHorizontal: space.lg, justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  bubble: { width: 40, height: 40, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  text: { flex: 1, minWidth: 0, gap: 2 },
  titleLine: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  shrink: { flexShrink: 1 },
  badge: { paddingHorizontal: space.sm, paddingVertical: 2, borderRadius: radius.sm },
  value: { alignItems: 'flex-end' },
});
