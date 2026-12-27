import { Linking } from 'react-native';

import { formatTime, REPAYMENT_HOUR, type Reminders } from '@/domain';
import { askToNotify, remindersSupported, usesTwelveHours } from '@/services/reminders';
import { useRemindersStore } from '@/store/remindersStore';
import { Button, confirm, notify, Text } from '@/ui';

export const repaymentTime = () => formatTime(REPAYMENT_HOUR, 0, usesTwelveHours());

/** Saves the reminder settings, asking the phone for permission first when one is being switched on. */
export async function saveReminders(change: Partial<Reminders>): Promise<void> {
  const { reminders, save } = useRemindersStore.getState();
  const next = { ...reminders, ...change };
  const switchedOn = (next.enabled && !reminders.enabled) || (next.repayments && !reminders.repayments);
  try {
    if (switchedOn && !(await askToNotify())) {
      const open = await confirm({
        title: 'Notifications are off',
        message: 'Allow notifications for MileSnap in your phone’s settings, then switch this on again.',
        confirmLabel: 'Open settings',
      });
      if (open) await Linking.openSettings();
      return;
    }
    await save(next);
  } catch {
    notify('Could not set the reminders', 'Please try again.');
  }
}

/** Offers the notification where a day to pay back is set, or says that it will come. */
export function RepaymentNotice() {
  const on = useRemindersStore((state) => state.reminders.repayments);
  if (!remindersSupported) return null;
  return on ? (
    <Text variant="small" color="textMuted" testID="repayments-notified">
      You get a notification at {repaymentTime()} on the day a repayment is due.
    </Text>
  ) : (
    <Button label="Notify me on repayment days" icon="bell-plus" variant="outlined" onPress={() => saveReminders({ repayments: true }).catch(() => undefined)} testID="notify-repayments" />
  );
}
