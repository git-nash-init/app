import { MaterialCommunityIcons } from '@expo/vector-icons';
import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';

import { formatDate, isoToDate, isValidIsoDate, toIsoDate, todayIso } from '@/domain/dates';
import type { IsoDate } from '@/domain/types';

import { Button, type IconName } from './Button';
import { Field } from './Field';
import { ScalePressable } from './Pressable';
import { Sheet } from './Sheet';
import { Text } from './Text';
import { BUTTON_HEIGHT, radius, space, useColors, useIsDark } from './theme';

export interface DateFieldProps {
  label: string;
  value: IsoDate;
  onChange: (value: IsoDate) => void;
  /** Days that have not come yet can be picked as well. */
  future?: boolean;
}

/** Typed YYYY-MM-DD field. Browser preview only; phones get their native picker. */
function TypedDateField({ label, value, onChange, future }: DateFieldProps) {
  const [draft, setDraft] = useState(value);
  // Reset the typed text when the value changes from outside (derived state, no effect needed).
  const [syncedValue, setSyncedValue] = useState(value);
  if (syncedValue !== value) {
    setSyncedValue(value);
    setDraft(value);
  }
  return (
    <Field
      label={label}
      value={draft}
      placeholder="YYYY-MM-DD"
      autoCapitalize="none"
      error={draft !== value && !isValidIsoDate(draft) ? 'Use the format YYYY-MM-DD' : null}
      onChangeText={(text) => {
        setDraft(text);
        if (isValidIsoDate(text) && (future || text <= todayIso())) onChange(text);
      }}
    />
  );
}

export interface TimeFieldProps {
  label: string;
  hour: number;
  minute: number;
  /** The time as text, in the phone's own style. */
  text: string;
  onChange: (hour: number, minute: number) => void;
}

/** Opens the platform's own clock. */
export function TimeField({ label, hour, minute, text, onChange }: TimeFieldProps) {
  const dark = useIsDark();
  const [open, setOpen] = useState(false);
  const value = new Date(2026, 0, 1, hour, minute);
  const pick = (date?: Date) => {
    if (date) onChange(date.getHours(), date.getMinutes());
  };
  const show = () => {
    if (Platform.OS === 'android') {
      DateTimePickerAndroid.open({ value, mode: 'time', onChange: (event, date) => (event.type === 'set' ? pick(date) : undefined) });
    } else {
      setOpen(true);
    }
  };
  return (
    <View style={styles.wrap}>
      <Text variant="smallStrong">{label}</Text>
      <PickerBox label={label} text={text} icon="clock-outline" hint="Opens the time picker" onPress={show} />
      {Platform.OS === 'ios' ? (
        <Sheet visible={open} onClose={() => setOpen(false)} title={label}>
          <DateTimePicker value={value} mode="time" display="spinner" themeVariant={dark ? 'dark' : 'light'} onChange={(_event, date) => pick(date)} />
          <Button label="Done" onPress={() => setOpen(false)} />
        </Sheet>
      ) : null}
    </View>
  );
}

function PickerBox({ label, text, icon, hint, onPress }: { label: string; text: string; icon: IconName; hint: string; onPress: () => void }) {
  const colors = useColors();
  return (
    <ScalePressable
      onPress={onPress}
      pressedScale={0.99}
      accessibilityRole="button"
      accessibilityLabel={`${label}: ${text}`}
      accessibilityHint={hint}
      style={[styles.box, { borderColor: colors.inputEdge, backgroundColor: colors.inputFill }]}>
      <Text numberOfLines={1} style={styles.value}>
        {text}
      </Text>
      <MaterialCommunityIcons name={icon} size={22} color={colors.text} />
    </ScalePressable>
  );
}

/** Opens the platform's own date picker: a dialog on Android, a calendar in a sheet on iOS. */
export function DateField(props: DateFieldProps) {
  const { label, value, onChange, future } = props;
  const colors = useColors();
  const dark = useIsDark();
  const [open, setOpen] = useState(false);

  if (Platform.OS === 'web') return <TypedDateField {...props} />;

  const show = () => {
    if (Platform.OS === 'ios') {
      setOpen(true);
      return;
    }
    DateTimePickerAndroid.open({
      value: isoToDate(value),
      mode: 'date',
      maximumDate: future ? undefined : new Date(),
      onChange: (event, date) => {
        if (event.type === 'set' && date) onChange(toIsoDate(date));
      },
    });
  };

  return (
    <View style={styles.wrap}>
      <Text variant="smallStrong">{label}</Text>
      <PickerBox label={label} text={formatDate(value, { weekday: true })} icon="calendar-month" hint="Opens the date picker" onPress={show} />
      {Platform.OS === 'ios' ? (
        <Sheet visible={open} onClose={() => setOpen(false)} title={label}>
          <DateTimePicker
            value={isoToDate(value)}
            mode="date"
            display="inline"
            maximumDate={future ? undefined : new Date()}
            themeVariant={dark ? 'dark' : 'light'}
            accentColor={colors.amber}
            onChange={(_event, date) => {
              if (date) onChange(toIsoDate(date));
            }}
          />
          <Button label="Done" onPress={() => setOpen(false)} />
        </Sheet>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 6 },
  box: {
    minHeight: BUTTON_HEIGHT,
    borderRadius: radius.cut,
    borderWidth: 2,
    paddingHorizontal: space.sm,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.xs,
  },
  value: { flexShrink: 1 },
});
