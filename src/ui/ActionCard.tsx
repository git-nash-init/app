import { MaterialCommunityIcons } from '@expo/vector-icons';
import { StyleSheet, View } from 'react-native';

import type { IconName } from './Button';
import { ScalePressable } from './Pressable';
import { Text } from './Text';
import { radius, space, useColors } from './theme';

export interface ActionCardProps {
  icon: IconName;
  title: string;
  body: string;
  onPress: () => void;
  /** paint: the page's main way forward. ink: the second. surface: the rest. */
  tone?: 'paint' | 'ink' | 'surface';
  /** Replaces the arrow, e.g. a live reading. */
  trailing?: string;
  disabled?: boolean;
  testID?: string;
}

/** A large button with room to say what it does. */
export function ActionCard({ icon, title, body, onPress, tone = 'surface', trailing, disabled, testID }: ActionCardProps) {
  const colors = useColors();
  const { bg, fg, sub } = {
    paint: { bg: colors.primary, fg: colors.onPrimary, sub: '#33310A' },
    ink: { bg: colors.ink, fg: colors.onInk, sub: colors.onInkMuted },
    surface: { bg: colors.surface, fg: colors.text, sub: colors.textMuted },
  }[tone];
  return (
    <ScalePressable
      onPress={onPress}
      disabled={disabled}
      pressedScale={0.98}
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${body}`}
      accessibilityState={{ disabled: Boolean(disabled) }}
      testID={testID}
      style={[styles.card, { backgroundColor: bg }]}>
      <MaterialCommunityIcons name={icon} size={30} color={fg} />
      <View style={styles.text}>
        <Text variant="title" style={{ color: fg }}>
          {title}
        </Text>
        <Text variant="small" style={{ color: sub }}>
          {body}
        </Text>
      </View>
      {trailing ? (
        <Text variant="title" tabular style={{ color: fg }}>
          {trailing}
        </Text>
      ) : (
        <MaterialCommunityIcons name="arrow-right" size={26} color={fg} />
      )}
    </ScalePressable>
  );
}

export interface ChoiceCardProps {
  title: string;
  body: string;
  selected: boolean;
  onPress: () => void;
  testID?: string;
}

/** One option in a single-choice list. The chosen one is painted. */
export function ChoiceCard({ title, body, selected, onPress, testID }: ChoiceCardProps) {
  const colors = useColors();
  const fg = selected ? colors.onPrimary : colors.text;
  return (
    <ScalePressable
      onPress={onPress}
      feedback="select"
      pressedScale={0.98}
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      accessibilityLabel={`${title}. ${body}`}
      testID={testID}
      style={[styles.choice, { backgroundColor: selected ? colors.primary : colors.surface }]}>
      <View style={styles.text}>
        <Text variant="bodyStrong" style={{ color: fg }}>
          {title}
        </Text>
        <Text variant="small" style={{ color: selected ? '#33310A' : colors.textMuted }}>
          {body}
        </Text>
      </View>
      <MaterialCommunityIcons name={selected ? 'check-bold' : 'circle-outline'} size={22} color={selected ? fg : colors.textFaint} />
    </ScalePressable>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md, minHeight: 84, borderRadius: radius.cut },
  text: { flex: 1, gap: 1 },
  choice: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingHorizontal: space.md, paddingVertical: space.sm, minHeight: 66, borderRadius: radius.cut },
});
