import { router } from 'expo-router';
import { useState } from 'react';
import { Image, StyleSheet } from 'react-native';

import { maybeShowInterstitial } from '@/ads/flows';
import { checkAmount, type ReceiptInput } from '@/domain';
import { deleteReceiptImage } from '@/services/images';
import { useDataStore } from '@/store/dataStore';
import { useReceiptFlow, type ReceiptDraft } from '@/store/draftStore';
import { useSettingsStore } from '@/store/settingsStore';
import { ScalePressable, confirm, notify, radius, toast, useColors } from '@/ui';

import { leaveFlow } from './tripFlow';

export const RECEIPT_STEPS = 3;

/** Opens the "add a receipt" flow, from a scan or empty to type in. */
export function startReceiptFlow(scan: ReceiptDraft | null): void {
  useReceiptFlow.getState().begin(scan, useSettingsStore.getState().settings.currency);
  router.push('/receipt/new');
}

/** The receipt as it will be saved, built from the flow's fields. */
export function flowToInput(): ReceiptInput {
  const flow = useReceiptFlow.getState();
  return {
    date: flow.date,
    merchant: flow.merchant.trim(),
    amountMinor: checkAmount(flow.amount).minor,
    currency: flow.currency,
    category: flow.category,
    notes: flow.notes.trim(),
    imageUri: flow.scan?.imageUri ?? null,
    ocrText: flow.scan?.ocrText ?? null,
    needsReview: false,
  };
}

/** Saves the flow's receipt and confirms it. Returns false, after telling the user, if saving failed. */
export async function saveNewReceipt(): Promise<boolean> {
  try {
    await useDataStore.getState().addReceipt(flowToInput());
  } catch {
    notify('Could not save', 'The receipt was not saved. Please try again.');
    return false;
  }
  // From here the photo belongs to a saved receipt and must be kept.
  useReceiptFlow.getState().markSaved();
  toast('Receipt saved');
  // A natural pause: the cap in ads/gating decides whether anything is shown.
  maybeShowInterstitial('log_saved').catch(() => undefined);
  return true;
}

/**
 * Called when the flow's first page goes away, which is when the flow ends. A scanned
 * photo that was never saved would be orphaned in app storage, so it is removed.
 */
export function discardUnsavedPhoto(): void {
  const { scan, saved } = useReceiptFlow.getState();
  if (scan?.imageUri && !saved) deleteReceiptImage(scan.imageUri);
}

/** Close button in the receipt flow: asks first if there is something to lose. */
export function confirmLeaveReceipt(): void {
  const { scan, merchant, amount, notes } = useReceiptFlow.getState();
  const dirty = Boolean(scan?.imageUri || merchant.trim() || amount.trim() || notes.trim());
  if (!dirty) {
    leaveFlow();
    return;
  }
  confirm({
    title: 'Discard this receipt?',
    message: scan?.imageUri ? 'The photo and what you have entered will not be saved.' : 'What you have entered will not be saved.',
    confirmLabel: 'Discard',
    destructive: true,
  })
    .then((ok) => {
      if (ok) leaveFlow();
    })
    .catch(() => undefined);
}

/** The receipt photo. Tap to enlarge it for checking against the fields. */
export function ReceiptPhoto({ uri }: { uri: string }) {
  const colors = useColors();
  const [expanded, setExpanded] = useState(false);
  return (
    <ScalePressable
      onPress={() => setExpanded((value) => !value)}
      pressedScale={0.99}
      accessibilityRole="imagebutton"
      accessibilityLabel="Receipt photo"
      accessibilityHint={expanded ? 'Shrinks the photo' : 'Enlarges the photo'}
      style={[styles.photo, { backgroundColor: colors.card, borderColor: colors.ghostEdge, height: expanded ? 520 : 200 }]}>
      <Image source={{ uri }} style={styles.fill} resizeMode="contain" accessibilityIgnoresInvertColors />
    </ScalePressable>
  );
}

const styles = StyleSheet.create({
  photo: { borderRadius: radius.lg, borderWidth: 1, overflow: 'hidden' },
  fill: { width: '100%', height: '100%' },
});
