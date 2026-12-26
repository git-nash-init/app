import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

export type Haptic = 'tap' | 'select' | 'success' | 'warning';

/** Short vibration that matches what just happened. Silent where the device has none. */
export function haptic(kind: Haptic): void {
  if (Platform.OS === 'web') return;
  const run = {
    tap: () => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light),
    select: () => Haptics.selectionAsync(),
    success: () => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success),
    warning: () => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning),
  }[kind];
  run().catch(() => undefined);
}
