import { MaterialCommunityIcons } from '@expo/vector-icons';
import { StyleSheet, View } from 'react-native';

import type { IconName } from './Button';
import { Glass } from './Glass';
import { ScalePressable } from './Pressable';
import { Text } from './Text';
import { radius, space, useColors } from './theme';

export interface ActionCardProps {
  icon: IconName;
  title: string;
  body: string;
  onPress: () => void;
  /** The page's main way forward gets the brighter glass. */
  emphasis?: boolean;
  /** Replaces the chevron, e.g. a live reading. */
  trailing?: string;
  disabled?: boolean;
  testID?: string;
}

/** A large glass button with room to say what it does: the entry point to a flow. */
export function ActionCard({ icon, title, body, onPress, emphasis = false, trailing, disabled, testID }: ActionCardProps) {
  const colors = useColors();
  return (
    <ScalePressable
      onPress={onPress}
      disabled={disabled}
      pressedScale={0.98}
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${body}`}
      accessibilityState={{ disabled: Boolean(disabled) }}
      testID={testID}>
      <Glass tone={emphasis ? 'selected' : 'ghost'} radius={radius.lg} style={styles.card}>
        <Glass tone={emphasis ? 'primary' : 'glass'} style={styles.icon}>
          <MaterialCommunityIcons name={icon} size={22} color={emphasis ? colors.onPrimary : colors.text} />
        </Glass>
        <View style={styles.text}>
          <Text variant="bodyStrong">{title}</Text>
          <Text variant="small" color="textMuted">
            {body}
          </Text>
        </View>
        {trailing ? (
          <Text variant="bodyStrong" tabular>
            {trailing}
          </Text>
        ) : (
          <MaterialCommunityIcons name="chevron-right" size={24} color={colors.textFaint} />
        )}
      </Glass>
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

/** One option in a single-choice list. The chosen card brightens and shows a tick. */
export function ChoiceCard({ title, body, selected, onPress, testID }: ChoiceCardProps) {
  const colors = useColors();
  return (
    <ScalePressable
      onPress={onPress}
      pressedScale={0.98}
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      accessibilityLabel={`${title}. ${body}`}
      testID={testID}>
      <Glass tone={selected ? 'selected' : 'ghost'} radius={radius.lg} style={styles.choice}>
        <View style={styles.text}>
          <Text variant="bodyStrong">{title}</Text>
          <Text variant="small" color="textMuted">
            {body}
          </Text>
        </View>
        <MaterialCommunityIcons
          name={selected ? 'check-circle' : 'circle-outline'}
          size={24}
          color={selected ? colors.primary : colors.textFaint}
        />
      </Glass>
    </ScalePressable>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', gap: space.sm, padding: space.md, minHeight: 80 },
  icon: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  text: { flex: 1, gap: 2 },
  choice: { flexDirection: 'row', alignItems: 'center', gap: space.sm, padding: space.md, minHeight: 72 },
});
