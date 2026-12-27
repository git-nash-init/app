import { getCalendars } from 'expo-localization';
import {
  AndroidImportance,
  cancelAllScheduledNotificationsAsync,
  getPermissionsAsync,
  requestPermissionsAsync,
  SchedulableTriggerInputTypes,
  scheduleNotificationAsync,
  setNotificationChannelAsync,
} from 'expo-notifications';
import { Platform } from 'react-native';

import type { Reminders } from '@/domain';

/**
 * Reminders made and shown by the phone itself. Nothing is sent from a server, so there is
 * no push token and no push entitlement, and they work without a connection.
 */
const CHANNEL = 'reminders';

/** Whether this phone writes times as "6:30 pm". */
export const usesTwelveHours = () => getCalendars()[0]?.uses24hourClock === false;

/** False in the browser preview. */
export const remindersSupported = Platform.OS !== 'web';

export async function askToNotify(): Promise<boolean> {
  if (Platform.OS === 'android') {
    // Android 13 and later only show the permission question once a channel exists.
    await setNotificationChannelAsync(CHANNEL, { name: 'Logging reminders', importance: AndroidImportance.DEFAULT });
  }
  const current = await getPermissionsAsync();
  if (current.granted) return true;
  if (!current.canAskAgain) return false;
  const asked = await requestPermissionsAsync({ ios: { allowAlert: true, allowSound: true, allowBadge: false } });
  return asked.granted;
}

/** Makes the phone's schedule match the setting. */
export async function applyReminders(reminders: Reminders): Promise<void> {
  if (!remindersSupported) return;
  await cancelAllScheduledNotificationsAsync();
  if (!reminders.enabled) return;
  for (const weekday of reminders.days) {
    await scheduleNotificationAsync({
      content: { title: 'Did you drive for work today?', body: 'Log the trip and any receipts while you remember them.' },
      trigger: { type: SchedulableTriggerInputTypes.WEEKLY, channelId: CHANNEL, weekday, hour: reminders.hour, minute: reminders.minute },
    });
  }
}
