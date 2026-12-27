import { useEffect, useRef, useState } from 'react';

import { maybeShowInterstitial } from '@/ads/flows';
import type { ReceiptInput } from '@/domain';
import { leave } from '@/features/navigation';
import { ReceiptForm } from '@/features/ReceiptForm';
import { deleteReceiptImage } from '@/services/images';
import { useDataStore } from '@/store/dataStore';
import { useHandoff } from '@/store/handoffStore';
import { celebrate, notify } from '@/ui';

export default function NewReceiptScreen() {
  const [scan] = useState(() => useHandoff.getState().scan);
  const saved = useRef(false);

  useEffect(() => {
    // Taken over by this form, so opening the form again starts empty.
    useHandoff.getState().set({ scan: null });
    return () => {
      // A photo whose receipt was never saved would be left behind in storage.
      if (scan && !saved.current) deleteReceiptImage(scan.imageFile);
    };
  }, [scan]);

  const save = async (input: ReceiptInput) => {
    try {
      await useDataStore.getState().add('receipts', input);
    } catch {
      notify('Could not save', 'The receipt was not saved. Please try again.');
      return;
    }
    saved.current = true;
    leave();
    celebrate('Receipt saved.');
    // A natural pause: the cap in ads/gating decides whether anything is shown.
    maybeShowInterstitial('log_saved').catch(() => undefined);
  };

  return <ReceiptForm receipt={null} scan={scan} onSave={save} />;
}
