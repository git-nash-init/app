import { router, useLocalSearchParams } from 'expo-router';
import { Stack } from 'expo-router/stack';
import { useState } from 'react';

import { ReceiptForm } from '@/features/ReceiptForm';
import { useDataStore } from '@/store/dataStore';
import { useReceiptDraft } from '@/store/draftStore';
import { EmptyState, Screen } from '@/ui';

export default function ReceiptScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const isNew = id === 'new';
  const receipt = useDataStore((state) => (isNew ? undefined : state.receipts.find((candidate) => candidate.id === Number(id))));
  // Taken once on mount: the draft belongs to this form and must not leak into the next new receipt.
  const [draft] = useState(() => (isNew ? useReceiptDraft.getState().take() : null));
  const close = () => (router.canGoBack() ? router.back() : router.replace('/receipts'));

  return (
    <Screen topInset={false}>
      <Stack.Screen options={{ title: isNew ? 'New receipt' : receipt?.needsReview ? 'Review receipt' : 'Edit receipt' }} />
      {isNew || receipt ? (
        <ReceiptForm receipt={receipt} draft={draft} onDone={close} />
      ) : (
        <EmptyState icon="receipt-text-remove-outline" title="Receipt not found" body="It may have been deleted." actionLabel="Go back" onAction={close} />
      )}
    </Screen>
  );
}
