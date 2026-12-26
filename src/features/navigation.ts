import { router } from 'expo-router';

import { confirm } from '@/ui';

/** Leaves a form or task and returns to the page it was opened from. */
export function leave(): void {
  if (router.canGoBack()) router.back();
  else router.replace('/');
}

/** Leaves a form, asking first when something would be lost. */
export function leaveAfterConfirm(dirty: boolean, title: string, message: string): void {
  if (!dirty) {
    leave();
    return;
  }
  confirm({ title, message, confirmLabel: 'Discard', destructive: true })
    .then((ok) => {
      if (ok) leave();
    })
    .catch(() => undefined);
}
