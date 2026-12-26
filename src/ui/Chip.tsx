import { MaterialCommunityIcons } from '@expo/vector-icons';
import { StyleSheet } from 'react-native';

import type { IconName } from './Button';
import { ScalePressable } from './Pressable';
import { Text } from './Text';
import { radius, space, useColors } from './theme';

export interface ChipProps {
  label: string;
  selected?: boolean;
  onPress: () => void;
  icon?: IconName;
  testID?: string;
}

/** Square-cut tag for filters and single choices. 40dp tall, extended to a 48dp target by hitSlop. */
export function Chip({ label, selected = false, onPress, icon, testID }: ChipProps) {
  const colors = useColors();
  const fg = selected ? colors.onPrimary : colors.text;
  return (
    <ScalePressable
      onPress={onPress}
      feedback="select"
      hitSlop={{ top: 4, bottom: 4 }}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={label}
      testID={testID}
      style={[
        styles.chip,
        { backgroundColor: selected ? colors.primary : 'transparent', borderColor: selected ? colors.primary : colors.inputEdge },
      ]}>
      {icon ? <MaterialCommunityIcons name={icon} size={18} color={fg} /> : null}
      <Text variant={selected ? 'smallStrong' : 'small'} style={{ color: fg }}>
        {label}
      </Text>
    </ScalePressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    height: 40,
    paddingHorizontal: space.sm,
    borderRadius: radius.cut,
    borderWidth: 1.5,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
});
