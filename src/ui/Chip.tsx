import { MaterialCommunityIcons } from '@expo/vector-icons';
import { StyleSheet, View } from 'react-native';

import type { IconName } from './Button';
import { ScalePressable } from './Pressable';
import { Text } from './Text';
import { radius, space, useColors } from './theme';

export interface ChipProps {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  icon?: IconName;
}

/** Filter chip. The 36dp visual sits inside a 48dp touch target via hitSlop. */
export function Chip({ label, selected = false, onPress, icon }: ChipProps) {
  const colors = useColors();
  const fg = selected ? colors.onPrimaryContainer : colors.textMuted;
  return (
    <ScalePressable
      onPress={onPress}
      disabled={!onPress}
      hitSlop={{ top: 6, bottom: 6 }}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={label}
      style={[
        styles.chip,
        {
          backgroundColor: selected ? colors.primaryContainer : colors.surface,
          borderColor: selected ? colors.primaryContainer : colors.outline,
          opacity: 1,
        },
      ]}>
      <View style={styles.row}>
        {icon ? <MaterialCommunityIcons name={icon} size={16} color={fg} /> : null}
        <Text variant="smallStrong" style={{ color: fg }}>
          {label}
        </Text>
      </View>
    </ScalePressable>
  );
}

const styles = StyleSheet.create({
  chip: { height: 36, borderRadius: radius.pill, borderWidth: 1, paddingHorizontal: space.md + 2, justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.xs + 2 },
});
