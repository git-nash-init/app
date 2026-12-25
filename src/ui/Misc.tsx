import { MaterialCommunityIcons } from '@expo/vector-icons';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button, type IconName } from './Button';
import { Glass } from './Glass';
import { Text } from './Text';
import { radius, space, useColors } from './theme';

export function Divider({ inset = 0 }: { inset?: number }) {
  const colors = useColors();
  return <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: colors.hairline, marginLeft: inset }} />;
}

/** Small uppercase eyebrow above a group (DESIGN.md "eyebrow-label"). */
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
      <Glass tone="selected" style={styles.emptyIcon}>
        <MaterialCommunityIcons name={icon} size={30} color={colors.accent} />
      </Glass>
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
}

export function StatTile({ label, value, caption, icon }: StatTileProps) {
  const colors = useColors();
  return (
    <View style={[styles.tile, { backgroundColor: colors.card, borderColor: colors.ghostEdge }]}>
      <View style={styles.tileHead}>
        <MaterialCommunityIcons name={icon} size={16} color={colors.accent} />
        <Text variant="legal" color="textMuted" numberOfLines={1} style={styles.shrink}>
          {label}
        </Text>
      </View>
      <Text variant="title" tabular numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>
        {value}
      </Text>
      {caption ? (
        <Text variant="legal" color="textMuted" numberOfLines={1}>
          {caption}
        </Text>
      ) : null}
    </View>
  );
}

/** Thin capsule segments showing how far through a flow the page is. */
export function StepProgress({ step, steps }: { step: number; steps: number }) {
  const colors = useColors();
  return (
    <View
      style={styles.progress}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={`Step ${step} of ${steps}`}
      accessibilityValue={{ min: 1, max: steps, now: step }}>
      {Array.from({ length: steps }, (_, index) => (
        <View key={index} style={[styles.progressBar, { backgroundColor: index < step ? colors.primary : colors.glassFill }]} />
      ))}
    </View>
  );
}

/** A label and its value on one line; used in review pages and summaries. */
export function Line({ label, value, strong, testID }: { label: string; value: string; strong?: boolean; testID?: string }) {
  return (
    <View style={styles.line}>
      <Text variant={strong ? 'bodyStrong' : 'body'} color={strong ? 'text' : 'textMuted'} style={styles.lineLabel}>
        {label}
      </Text>
      <Text variant="bodyStrong" tabular testID={testID} style={styles.lineValue}>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 24, marginTop: space.xs },
  empty: { alignItems: 'center', paddingVertical: space.xl, paddingHorizontal: space.md, gap: space.xs },
  emptyIcon: { width: 64, height: 64, alignItems: 'center', justifyContent: 'center', marginBottom: space.xs },
  emptyBody: { maxWidth: 320 },
  emptyAction: { alignSelf: 'center', marginTop: space.sm },
  tile: { flex: 1, borderRadius: radius.lg, borderWidth: 1, padding: space.sm, gap: space.xxs, minWidth: 0 },
  tileHead: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  shrink: { flexShrink: 1 },
  progress: { flexDirection: 'row', gap: 6, flex: 1, alignItems: 'center' },
  progressBar: { flex: 1, height: 4, borderRadius: 2 },
  line: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: space.md },
  lineLabel: { flexShrink: 1 },
  lineValue: { flexShrink: 1, textAlign: 'right' },
});
