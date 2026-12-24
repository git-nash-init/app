import { MaterialCommunityIcons } from '@expo/vector-icons';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button, type IconName } from './Button';
import { Text } from './Text';
import { radius, space, useColors } from './theme';

export function Divider({ inset = 0 }: { inset?: number }) {
  const colors = useColors();
  return <View style={{ height: StyleSheet.hairlineWidth * 2, backgroundColor: colors.outline, marginLeft: inset }} />;
}

export function SectionHeader({ title, action }: { title: string; action?: ReactNode }) {
  return (
    <View style={styles.section}>
      <Text variant="label" color="textMuted" accessibilityRole="header">
        {title}
      </Text>
      {action}
    </View>
  );
}

export interface EmptyStateProps {
  icon: IconName;
  title: string;
  body: string;
  actionLabel?: string;
  onAction?: () => void;
}

export function EmptyState({ icon, title, body, actionLabel, onAction }: EmptyStateProps) {
  const colors = useColors();
  return (
    <View style={styles.empty}>
      <View style={[styles.emptyIcon, { backgroundColor: colors.primaryContainer }]}>
        <MaterialCommunityIcons name={icon} size={32} color={colors.onPrimaryContainer} />
      </View>
      <Text variant="title" align="center">
        {title}
      </Text>
      <Text variant="small" color="textMuted" align="center" style={styles.emptyBody}>
        {body}
      </Text>
      {actionLabel && onAction ? <Button label={actionLabel} onPress={onAction} block={false} variant="tonal" style={styles.emptyAction} /> : null}
    </View>
  );
}

export interface StatTileProps {
  label: string;
  value: string;
  caption?: string;
  icon: IconName;
  tone?: 'primary' | 'tertiary';
}

export function StatTile({ label, value, caption, icon, tone = 'primary' }: StatTileProps) {
  const colors = useColors();
  const fg = tone === 'primary' ? colors.primary : colors.tertiary;
  return (
    <View style={[styles.tile, { backgroundColor: colors.surface, borderColor: colors.outline }]}>
      <View style={styles.tileHead}>
        <MaterialCommunityIcons name={icon} size={18} color={fg} />
        <Text variant="label" color="textMuted" numberOfLines={1} style={styles.shrink}>
          {label}
        </Text>
      </View>
      <Text variant="headline" tabular numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
      {caption ? (
        <Text variant="small" color="textMuted" numberOfLines={1}>
          {caption}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 24 },
  empty: { alignItems: 'center', paddingVertical: space.xxl, paddingHorizontal: space.xl, gap: space.sm },
  emptyIcon: { width: 64, height: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center', marginBottom: space.sm },
  emptyBody: { maxWidth: 320 },
  emptyAction: { alignSelf: 'center', marginTop: space.md },
  tile: { flex: 1, borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth * 2, padding: space.lg, gap: space.xs, minWidth: 0 },
  tileHead: { flexDirection: 'row', alignItems: 'center', gap: space.xs + 2 },
  shrink: { flexShrink: 1 },
});
