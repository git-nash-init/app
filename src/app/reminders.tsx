import { useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';

import { describeReminders, formatTime, WEEKDAYS, type Reminders } from '@/domain';
import { askToNotify, remindersSupported, usesTwelveHours } from '@/services/reminders';
import { useRemindersStore } from '@/store/remindersStore';
import { Chip, FlowScreen, SceneArt, Segmented, Sign, Text, TimeField, confirm, notify, space } from '@/ui';

export default function RemindersScreen() {
  const reminders = useRemindersStore((state) => state.reminders);
  const [busy, setBusy] = useState(false);
  const hours12 = usesTwelveHours();

  const save = async (next: Reminders) => {
    if (busy) return;
    setBusy(true);
    try {
      if (next.enabled && !reminders.enabled && !(await askToNotify())) {
        const open = await confirm({
          title: 'Notifications are off',
          message: 'Allow notifications for MileSnap in your phone’s settings, then switch reminders on here.',
          confirmLabel: 'Open settings',
        });
        if (open) await Linking.openSettings();
        return;
      }
      await useRemindersStore.getState().save(next);
    } catch {
      notify('Could not set the reminders', 'Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const change = (next: Partial<Reminders>) => save({ ...reminders, ...next }).catch(() => undefined);
  const toggleDay = (day: number) => {
    const days = reminders.days.includes(day) ? reminders.days.filter((other) => other !== day) : [...reminders.days, day];
    // One day has to stay; "Off" is the way to have none.
    if (days.length > 0) change({ days });
  };

  return (
    <FlowScreen title="Reminders" hero={<SceneArt scene="road" ratio={2.3} />}>
      <Text color="textMuted">A short notification at the end of a working day, so no trip is forgotten.</Text>
      {remindersSupported ? (
        <>
          <Segmented<'off' | 'on'>
            label="Reminders"
            value={reminders.enabled ? 'on' : 'off'}
            onChange={(value) => change({ enabled: value === 'on' })}
            options={[
              { value: 'off', label: 'Off', testID: 'reminders-off' },
              { value: 'on', label: 'On', testID: 'reminders-on' },
            ]}
          />
          <View style={styles.group}>
            <Text variant="smallStrong">Days</Text>
            <View style={styles.wrap}>
              {WEEKDAYS.map(({ day, short }) => (
                <Chip key={day} label={short} selected={reminders.days.includes(day)} onPress={() => toggleDay(day)} testID={`reminder-${short}`} />
              ))}
            </View>
          </View>
          <TimeField label="Time" hour={reminders.hour} minute={reminders.minute} text={formatTime(reminders.hour, reminders.minute, hours12)} onChange={(hour, minute) => change({ hour, minute })} />
          <Sign tone={reminders.enabled ? 'guide' : 'plain'} accessible>
            <Text variant="title" style={reminders.enabled ? undefined : styles.plain} color={reminders.enabled ? 'onMoney' : undefined} testID="reminders-state">
              {reminders.enabled ? describeReminders(reminders, hours12) : 'Reminders are off'}
            </Text>
          </Sign>
          <Text variant="small" color="textMuted">
            Your phone shows these by itself, without a connection. To save battery it can be some minutes late.
          </Text>
        </>
      ) : (
        <Text>Reminders work in the phone app, not in the browser preview.</Text>
      )}
    </FlowScreen>
  );
}

const styles = StyleSheet.create({
  group: { gap: space.xs },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xs },
  plain: { color: '#000000' },
});
