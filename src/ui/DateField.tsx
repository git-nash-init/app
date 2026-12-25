import { MaterialCommunityIcons } from '@expo/vector-icons';
import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';

import { formatDate, isoToDate, isValidIsoDate, toIsoDate, todayIso } from '@/domain/dates';
import type { IsoDate } from '@/domain/types';

import { Field } from './Field';
import { ScalePressable } from './Pressable';
import { Text } from './Text';
import { BUTTON_HEIGHT, space, useColors } from './theme';

export interface DateFieldProps {
  label: string;
  value: IsoDate;
  onChange: (value: IsoDate) => void;
}

/** Opens the native Android date dialog. On web (dev preview only) it is a typed YYYY-MM-DD field. */
export function DateField({ label, value, onChange }: DateFieldProps) {
  const colors = useColors();
  const [draft, setDraft] = useState(value);
  // Reset the typed text when the value changes from outside (derived state, no effect needed).
  const [syncedValue, setSyncedValue] = useState(value);
  if (syncedValue !== value) {
    setSyncedValue(value);
    setDraft(value);
  }

  if (Platform.OS !== 'android') {
    return (
      <Field
        label={label}
        value={draft}
        placeholder="YYYY-MM-DD"
        autoCapitalize="none"
        error={draft !== value && !isValidIsoDate(draft) ? 'Use the format YYYY-MM-DD' : null}
        onChangeText={(text) => {
          setDraft(text);
          if (isValidIsoDate(text) && text <= todayIso()) onChange(text);
        }}
      />
    );
  }

  const open = () =>
    DateTimePickerAndroid.open({
      value: isoToDate(value),
      mode: 'date',
      maximumDate: new Date(),
      onChange: (event, date) => {
        if (event.type === 'set' && date) onChange(toIsoDate(date));
      },
    });

  return (
    <View style={styles.wrap}>
      <Text variant="smallStrong" color="textMuted">
        {label}
      </Text>
      <ScalePressable
        onPress={open}
        pressedScale={0.99}
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${formatDate(value, { weekday: true })}`}
        accessibilityHint="Opens the date picker"
        style={[styles.box, { borderColor: colors.inputEdge, backgroundColor: colors.inputFill }]}>
        <View style={styles.row}>
          <Text>{formatDate(value, { weekday: true })}</Text>
          <MaterialCommunityIcons name="calendar-month-outline" size={22} color={colors.textMuted} />
        </View>
      </ScalePressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: space.xs },
  box: { minHeight: BUTTON_HEIGHT, borderRadius: BUTTON_HEIGHT / 2, borderWidth: 1, paddingHorizontal: space.lg, justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
});
