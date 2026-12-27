import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { SceneArt, type Scene } from './Art';
import { Button } from './Button';
import { Text } from './Text';
import { space, useColors } from './theme';

export function Divider({ inset = 0 }: { inset?: number }) {
  const colors = useColors();
  return <View style={{ height: 1, backgroundColor: colors.hairline, marginLeft: inset }} />;
}

export function SectionHeader({ title, action }: { title: string; action?: ReactNode }) {
  return (
    <View style={styles.section}>
      <Text variant="title" accessibilityRole="header" style={styles.shrink}>
        {title}
      </Text>
      {action}
    </View>
  );
}

export interface EmptyStateProps {
  scene?: Scene;
  title: string;
  body: string;
  actionLabel?: string;
  onAction?: () => void;
}

export function EmptyState({ scene = 'empty', title, body, actionLabel, onAction }: EmptyStateProps) {
  return (
    <View style={styles.empty}>
      <SceneArt scene={scene} ratio={2} />
      <View style={styles.emptyText}>
        <Text variant="title">{title}</Text>
        <Text variant="small" color="textMuted">
          {body}
        </Text>
        {actionLabel && onAction ? <Button label={actionLabel} onPress={onAction} block={false} variant="dark" style={styles.emptyAction} /> : null}
      </View>
    </View>
  );
}

/** One figure in a strip. The figure leads; the label explains it. */
export function Stat({ label, value, caption }: { label: string; value: string; caption?: string }) {
  return (
    <View style={styles.stat}>
      <Text variant="title" tabular numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>
        {value}
      </Text>
      <Text variant="small" color="textMuted" numberOfLines={1}>
        {label}
      </Text>
      {caption ? (
        <Text variant="small" color="textFaint" numberOfLines={1}>
          {caption}
        </Text>
      ) : null}
    </View>
  );
}

/** Lane dashes showing how far through setup the page is; the ones already driven are painted. */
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
        <View key={index} style={[styles.dash, { backgroundColor: index < step ? colors.primary : colors.surfaceStrong }]} />
      ))}
    </View>
  );
}

/** A label and its value on one line; used in summaries. */
export function Line({ label, value, strong, testID }: { label: string; value: string; strong?: boolean; testID?: string }) {
  return (
    <View style={styles.line}>
      <Text variant={strong ? 'bodyStrong' : 'body'} color={strong ? 'text' : 'textMuted'} style={styles.shrink}>
        {label}
      </Text>
      <Text variant={strong ? 'title' : 'bodyStrong'} tabular testID={testID} style={styles.lineValue}>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 40, marginTop: space.sm, gap: space.sm },
  shrink: { flexShrink: 1 },
  empty: { overflow: 'hidden' },
  emptyText: { padding: space.md, gap: space.xxs },
  emptyAction: { marginTop: space.sm },
  stat: { flex: 1, minWidth: 0 },
  progress: { flexDirection: 'row', gap: space.xs, flex: 1, alignItems: 'center' },
  dash: { flex: 1, height: 7 },
  line: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: space.md },
  // The label gives way, so a minus sign is never left on a line of its own.
  lineValue: { flexShrink: 0, textAlign: 'right' },
});
