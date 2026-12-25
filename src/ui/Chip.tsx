import { MaterialCommunityIcons } from '@expo/vector-icons';
import { StyleSheet, View } from 'react-native';

import type { IconName } from './Button';
import { Glass } from './Glass';
import { ScalePressable } from './Pressable';
import { Text } from './Text';
import { space, useColors } from './theme';

export interface ChipProps {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  icon?: IconName;
  testID?: string;
}

/** Glass capsule for filters and single choices. The 36dp visual sits in a 48dp touch target via hitSlop. */
export function Chip({ label, selected = false, onPress, icon, testID }: ChipProps) {
  const colors = useColors();
  const fg = selected ? colors.text : colors.textMuted;
  return (
    <ScalePressable
      onPress={onPress}
      disabled={!onPress}
      hitSlop={{ top: 6, bottom: 6 }}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={label}
      testID={testID}
      style={styles.keepOpacity}>
      <Glass tone={selected ? 'selected' : 'ghost'} style={styles.chip}>
        <View style={styles.row}>
          {icon ? <MaterialCommunityIcons name={icon} size={16} color={selected ? colors.accent : fg} /> : null}
          <Text variant={selected ? 'smallStrong' : 'small'} style={{ color: fg }}>
            {label}
          </Text>
        </View>
      </Glass>
    </ScalePressable>
  );
}

const styles = StyleSheet.create({
  // A chip without onPress is a label, not a disabled control, so it keeps full opacity.
  keepOpacity: { opacity: 1 },
  chip: { height: 36, paddingHorizontal: space.md, justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 6 },
});
