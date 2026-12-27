import { useLocalSearchParams } from 'expo-router';

import type { Receipt, ReceiptInput } from '@/domain';
import { leave } from '@/features/navigation';
import { ReceiptForm } from '@/features/ReceiptForm';
import { useDataStore } from '@/store/dataStore';
import { EmptyState, FlowScreen, celebrate, confirm, notify, toast } from '@/ui';

function EditReceipt({ receipt }: { receipt: Receipt }) {
  const save = async (input: ReceiptInput) => {
    try {
      await useDataStore.getState().edit('receipts', receipt.id, input);
      leave();
      celebrate(receipt.needsReview ? 'Receipt confirmed.' : 'Receipt updated.');
    } catch {
      notify('Could not save', 'The receipt was not saved. Please try again.');
    }
  };

  const remove = async () => {
    const ok = await confirm({
      title: 'Delete this receipt?',
      message: 'The receipt and its photo will be removed from this device. This cannot be undone.',
      confirmLabel: 'Delete',
      destructive: true,
    });
    if (!ok) return;
    try {
      leave();
      await useDataStore.getState().remove('receipts', receipt.id);
      toast('Receipt deleted');
    } catch {
      notify('Could not delete', 'The receipt was not deleted. Please try again.');
    }
  };

  return <ReceiptForm receipt={receipt} onSave={save} onDelete={() => remove().catch(() => undefined)} />;
}

export default function EditReceiptScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const receipt = useDataStore((state) => state.receipts.find((candidate) => candidate.id === Number(id)));

  if (!receipt) {
    return (
      <FlowScreen title="Edit receipt">
        <EmptyState scene="wrong" title="Receipt not found" body="It may have been deleted." actionLabel="Go back" onAction={leave} />
      </FlowScreen>
    );
  }
  // Keyed so the fields reload if a different receipt is opened in the same page instance.
  return <EditReceipt key={receipt.id} receipt={receipt} />;
}
