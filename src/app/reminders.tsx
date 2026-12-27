import { useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';

import { describeReminders, formatTime, WEEKDAYS, type Reminders } from '@/domain';
import { repaymentTime, saveReminders } from '@/features/notifications';
import { remindersSupported, usesTwelveHours } from '@/services/reminders';
import { useRemindersStore } from '@/store/remindersStore';
import { Chip, FlowScreen, SceneArt, SectionHeader, Segmented, Sign, Text, TimeField, space } from '@/ui';

export default function RemindersScreen() {
  const reminders = useRemindersStore((state) => state.reminders);
  const [busy, setBusy] = useState(false);
  const hours12 = usesTwelveHours();

  const change = (next: Partial<Reminders>) => {
    if (busy) return;
    setBusy(true);
    saveReminders(next).finally(() => setBusy(false));
  };
  const toggleDay = (day: number) => {
    const days = reminders.days.includes(day) ? reminders.days.filter((other) => other !== day) : [...reminders.days, day];
    // One day has to stay; "Off" is the way to have none.
    if (days.length > 0) change({ days });
  };

  return (
    <FlowScreen title="Reminders" hero={<SceneArt scene="road" ratio={2.3} />}>
      {remindersSupported ? (
        <>
          <SectionHeader title="Log your trips" />
          <Text color="textMuted">A short notification at the end of a working day, so no trip is forgotten.</Text>
          <Segmented<'off' | 'on'>
            label="Reminders to log trips"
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
              {reminders.enabled ? describeReminders(reminders, hours12) : 'Trip reminders are off'}
            </Text>
          </Sign>
          <SectionHeader title="Money owed" />
          <Text color="textMuted">A notification at {repaymentTime()} on the day a repayment is due, for what you lent and what you borrowed.</Text>
          <Segmented<'off' | 'on'>
            label="Notifications on repayment days"
            value={reminders.repayments ? 'on' : 'off'}
            onChange={(value) => change({ repayments: value === 'on' })}
            options={[
              { value: 'off', label: 'Off', testID: 'repayments-off' },
              { value: 'on', label: 'On', testID: 'repayments-on' },
            ]}
          />
          <Text variant="small" color="textMuted">
            Your phone shows these by itself, without a connection.{Platform.OS === 'android' ? ' To save battery, Android may show one up to an hour late.' : ''}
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
