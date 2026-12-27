import { getCalendars } from 'expo-localization';
import {
  addNotificationResponseReceivedListener,
  AndroidImportance,
  AndroidNotificationVisibility,
  cancelScheduledNotificationAsync,
  clearLastNotificationResponse,
  getAllScheduledNotificationsAsync,
  getLastNotificationResponse,
  getPermissionsAsync,
  type NotificationResponse,
  requestPermissionsAsync,
  SchedulableTriggerInputTypes,
  scheduleNotificationAsync,
  setNotificationChannelAsync,
  setNotificationHandler,
} from 'expo-notifications';
import { Platform } from 'react-native';

import { isoToDate, REPAYMENT_HOUR, toIsoDate, type DueNotice, type Reminders } from '@/domain';

/**
 * Reminders made and shown by the phone itself. Nothing is sent from a server, so there is
 * no push token and no push entitlement, and they work without a connection.
 */
const CHANNEL = 'reminders';
const REPAYMENTS = 'repayments';

/** Whether this phone writes times as "6:30 pm". */
export const usesTwelveHours = () => getCalendars()[0]?.uses24hourClock === false;

/** False in the browser preview. */
export const remindersSupported = Platform.OS !== 'web';

// Without this, a phone keeps back a notification that comes while the app is open.
if (remindersSupported) {
  setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
  });
}

async function createChannels(): Promise<void> {
  if (Platform.OS !== 'android') return;
  await setNotificationChannelAsync(CHANNEL, { name: 'Logging reminders', importance: AndroidImportance.DEFAULT });
  await setNotificationChannelAsync(REPAYMENTS, {
    name: 'Repayments due',
    importance: AndroidImportance.DEFAULT,
    // Names and amounts: a phone set to hide private content keeps them off the lock screen.
    lockscreenVisibility: AndroidNotificationVisibility.PRIVATE,
  });
}

export async function askToNotify(): Promise<boolean> {
  // Android 13 and later only show the permission question once a channel exists.
  await createChannels();
  const current = await getPermissionsAsync();
  if (current.granted) return true;
  if (!current.canAskAgain) return false;
  const asked = await requestPermissionsAsync({ ios: { allowAlert: true, allowSound: true, allowBadge: false } });
  return asked.granted;
}

const dueId = (date: string) => `due-${date}`;

async function schedule(reminders: Reminders, notices: readonly DueNotice[]): Promise<void> {
  const now = new Date();
  // Android may show one up to an hour late. Today's is then still waiting, and its time has
  // passed, so it could not be set again: leave it.
  const today = dueId(toIsoDate(now));
  const waiting = notices.some(({ date }) => dueId(date) === today) ? today : null;
  for (const { identifier } of await getAllScheduledNotificationsAsync()) {
    if (identifier !== waiting) await cancelScheduledNotificationAsync(identifier);
  }
  if (reminders.enabled) {
    for (const weekday of reminders.days) {
      await scheduleNotificationAsync({
        content: { title: 'Did you drive for work today?', body: 'Log the trip and any receipts while you remember them.' },
        trigger: { type: SchedulableTriggerInputTypes.WEEKLY, channelId: CHANNEL, weekday, hour: reminders.hour, minute: reminders.minute },
      });
    }
  }
  for (const { date, title, body } of notices) {
    const at = isoToDate(date);
    at.setHours(REPAYMENT_HOUR, 0, 0, 0);
    if (at <= now) continue;
    await scheduleNotificationAsync({
      identifier: dueId(date),
      content: { title, body, data: { open: 'loans' } },
      trigger: { type: SchedulableTriggerInputTypes.DATE, channelId: REPAYMENTS, date: at },
    });
  }
}

let last: Promise<void> = Promise.resolve();

/** Makes the phone's schedule match the settings and what is owed. One at a time, so two quick changes cannot mix. */
export function applyReminders(reminders: Reminders, notices: readonly DueNotice[]): Promise<void> {
  if (!remindersSupported) return Promise.resolve();
  const next = last.then(() => schedule(reminders, notices));
  last = next.catch(() => undefined);
  return next;
}

/** Calls back when a repayment notification is tapped, also when that tap started the app. */
export function onRepaymentTap(open: () => void): () => void {
  if (!remindersSupported) return () => undefined;
  let handled = '';
  const handle = (response: NotificationResponse | null) => {
    if (response?.notification.request.content.data?.open !== 'loans') return;
    const key = `${response.notification.request.identifier} ${response.notification.date}`;
    clearLastNotificationResponse();
    if (key === handled) return;
    handled = key;
    open();
  };
  const subscription = addNotificationResponseReceivedListener(handle);
  handle(getLastNotificationResponse());
  return () => subscription.remove();
}
