import { Fragment, useMemo, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native';

import { maybeShowInterstitial, spendScans, unlockMoreScans } from '@/ads/flows';
import { FREE_SCANS_PER_DAY, SCANS_PER_REWARD, scansRemaining } from '@/ads/gating';
import {
  CATEGORY_LABEL,
  formatMoney,
  formatMonthYear,
  inRange,
  monthRangeOf,
  RECEIPT_CATEGORIES,
  todayIso,
  type ReceiptCategory,
} from '@/domain';
import { CATEGORY_ICON, ReceiptRow } from '@/features/activity';
import { openReceiptForm } from '@/features/entry';
import { importBatch, prepareDraft } from '@/features/scanFlow';
import { captureReceipt, pickReceipts, type PickedImage } from '@/services/images';
import { useDataStore } from '@/store/dataStore';
import { useEntitlementsStore } from '@/store/entitlementsStore';
import { useSettingsStore } from '@/store/settingsStore';
import {
  ActionCard,
  Button,
  Card,
  Chip,
  Divider,
  EmptyState,
  ROW_INSET,
  SceneArt,
  Screen,
  SectionHeader,
  Sheet,
  Text,
  notify,
  space,
  toast,
  useColors,
} from '@/ui';

type Filter = 'all' | 'review' | ReceiptCategory;

const PAGE = 30;

/** What the user was doing when they ran out of free scans. */
type Pending = { kind: 'camera' } | { kind: 'photos'; images: PickedImage[] };

export default function ReceiptsScreen() {
  const colors = useColors();
  const settings = useSettingsStore((state) => state.settings);
  const receipts = useDataStore((state) => state.receipts);
  const entitlements = useEntitlementsStore((state) => state.entitlements);
  const [filter, setFilter] = useState<Filter>('all');
  const [limit, setLimit] = useState(PAGE);
  const [busy, setBusy] = useState<string | null>(null);
  const [pending, setPending] = useState<Pending | null>(null);
  const [adLoading, setAdLoading] = useState(false);

  const today = todayIso();
  const scansLeft = scansRemaining(entitlements, today);
  const reviewCount = useMemo(() => receipts.filter((receipt) => receipt.needsReview).length, [receipts]);
  const activeFilter: Filter = filter === 'review' && reviewCount === 0 ? 'all' : filter;

  const visible = useMemo(
    () =>
      receipts.filter((receipt) =>
        activeFilter === 'all' ? true : activeFilter === 'review' ? receipt.needsReview : receipt.category === activeFilter
      ),
    [receipts, activeFilter]
  );
  const monthTotal = useMemo(() => {
    const range = monthRangeOf(today);
    return receipts
      .filter((receipt) => inRange(receipt.date, range) && receipt.currency === settings.currency)
      .reduce((sum, receipt) => sum + receipt.amountMinor, 0);
  }, [receipts, today, settings.currency]);

  /** One photo: read it (if allowed) and open the form with the values filled in. */
  const openSingle = async (image: PickedImage, useOcr: boolean) => {
    setBusy(useOcr ? 'Reading receipt…' : 'Saving photo…');
    try {
      const draft = await prepareDraft(image, useOcr, settings.region);
      if (useOcr) await spendScans(1);
      openReceiptForm(draft);
    } catch {
      notify('Could not use that photo', 'Try taking the photo again, or add the receipt by hand.');
    } finally {
      setBusy(null);
    }
  };

  const runCamera = async (useOcr: boolean) => {
    const picked = await captureReceipt();
    if (picked.status === 'denied') {
      notify('Camera access is off', "Allow camera access for MileSnap in your phone's settings, or import a photo instead.");
      return;
    }
    if (picked.status !== 'picked' || !picked.images[0]) return;
    await openSingle(picked.images[0], useOcr);
  };

  const runPhotos = async (images: PickedImage[], ocrCount: number) => {
    if (images.length === 1) {
      await openSingle(images[0], ocrCount > 0);
      return;
    }
    setBusy(`Importing 1 of ${images.length}…`);
    try {
      const result = await importBatch(images, ocrCount, settings, (done, total) => setBusy(`Importing ${done + 1} of ${total}…`));
      await spendScans(result.scanned);
      if (result.saved > 0) {
        setFilter('review');
        toast(`${result.saved} ${result.saved === 1 ? 'receipt' : 'receipts'} imported. Check each amount.`);
        // A batch counts as one saved log towards the interstitial cap.
        maybeShowInterstitial('log_saved').catch(() => undefined);
      }
      if (result.failed > 0) {
        notify('Some photos were skipped', `${result.failed} of ${images.length} photos could not be imported.`);
      }
    } finally {
      setBusy(null);
    }
  };

  const onScan = () => {
    if (scansLeft <= 0) setPending({ kind: 'camera' });
    else runCamera(true).catch(() => undefined);
  };

  const onImport = async () => {
    const picked = await pickReceipts(true);
    if (picked.status !== 'picked' || picked.images.length === 0) return;
    if (picked.images.length > scansLeft) setPending({ kind: 'photos', images: picked.images });
    else await runPhotos(picked.images, picked.images.length);
  };

  /** Continues the interrupted action with however many scans are now available. */
  const resume = async (action: Pending, available: number) => {
    setPending(null);
    if (action.kind === 'camera') await runCamera(available > 0);
    else await runPhotos(action.images, Math.min(available, action.images.length));
  };

  const watchAdForScans = async () => {
    if (!pending) return;
    const action = pending;
    setAdLoading(true);
    const outcome = await unlockMoreScans();
    setAdLoading(false);
    if (outcome === 'dismissed') {
      toast('Ad closed early, so no scans were added');
      return;
    }
    if (outcome === 'unlocked-no-ad') toast(`No ad available right now. ${SCANS_PER_REWARD} scans added anyway.`);
    await resume(action, scansRemaining(useEntitlementsStore.getState().entitlements, todayIso()));
  };

  // A long list is drawn a page at a time, so opening this tab stays quick with years of receipts.
  const shown = visible.slice(0, limit);
  const choose = (next: Filter) => {
    setFilter(next);
    setLimit(PAGE);
  };

  const pendingCount = pending?.kind === 'photos' ? pending.images.length : 1;

  return (
    <Screen
      title="Receipts"
      subtitle={`${formatMoney(monthTotal, settings.currency)} spent in ${formatMonthYear(today)}`}
      hero={<SceneArt scene="receipts" ratio={1.9} />}>
      <View style={styles.actions}>
        <ActionCard
          tone="paint"
          icon="camera"
          title="Scan a receipt"
          body="Take a photo and the details are read for you"
          onPress={onScan}
          disabled={busy !== null}
          testID="scan-receipt"
        />
        <View style={styles.actionRow}>
          <Button
            label="From photos"
            icon="image-multiple"
            variant="dark"
            onPress={() => onImport().catch(() => undefined)}
            disabled={busy !== null}
            testID="import-receipts"
            style={styles.flex}
          />
          <Button
            label="Type it in"
            icon="pencil"
            variant="outlined"
            onPress={() => openReceiptForm()}
            disabled={busy !== null}
            testID="add-receipt-manual"
            style={styles.flex}
          />
        </View>
        {busy ? (
          <View style={styles.busy} accessibilityLiveRegion="polite">
            <ActivityIndicator color={colors.text} />
            <Text variant="bodyStrong">{busy}</Text>
          </View>
        ) : (
          <Text variant="small" color="textMuted" testID="scan-quota">
            {scansLeft > 0
              ? `${scansLeft} ${scansLeft === 1 ? 'scan' : 'scans'} left today. Photos are read on your phone, nothing is uploaded.`
              : `You have used today's ${FREE_SCANS_PER_DAY} free scans. Watch a short ad for ${SCANS_PER_REWARD} more, or type receipts in.`}
          </Text>
        )}
      </View>

      {receipts.length === 0 ? (
        <Card padded={false}>
          <EmptyState title="No receipts yet" body="Photograph one and MileSnap reads the shop, date and total for you." />
        </Card>
      ) : (
        <>
          <SectionHeader title={activeFilter === 'all' ? 'All receipts' : `${visible.length} ${visible.length === 1 ? 'receipt' : 'receipts'}`} />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips} style={styles.chipScroll}>
            <Chip label={`All (${receipts.length})`} selected={activeFilter === 'all'} onPress={() => choose('all')} />
            {reviewCount > 0 ? (
              <Chip label={`To check (${reviewCount})`} icon="alert" selected={activeFilter === 'review'} onPress={() => choose('review')} />
            ) : null}
            {RECEIPT_CATEGORIES.map((category) => (
              <Chip
                key={category}
                label={CATEGORY_LABEL[category]}
                icon={CATEGORY_ICON[category]}
                selected={activeFilter === category}
                onPress={() => choose(category)}
              />
            ))}
          </ScrollView>
          <Card padded={false}>
            {visible.length === 0 ? (
              <EmptyState title="Nothing in this category" body="Choose another filter to see your other receipts." />
            ) : (
              shown.map((receipt, index) => (
                <Fragment key={receipt.id}>
                  {index > 0 ? <Divider inset={ROW_INSET} /> : null}
                  <ReceiptRow receipt={receipt} />
                </Fragment>
              ))
            )}
          </Card>
          {visible.length > shown.length ? (
            <Button label={`Show more (${visible.length - shown.length})`} variant="outlined" onPress={() => setLimit(limit + PAGE)} testID="receipts-more" />
          ) : null}
        </>
      )}

      <Sheet visible={pending !== null} onClose={() => setPending(null)} title="Out of free scans">
        <Text color="textMuted">
          {pending?.kind === 'photos'
            ? `You picked ${pendingCount} photos and have ${scansLeft} free ${scansLeft === 1 ? 'scan' : 'scans'} left.`
            : `The ${FREE_SCANS_PER_DAY} free scans reset at midnight.`}{' '}
          Watch one short ad to add {SCANS_PER_REWARD} scans, or carry on and type the details yourself.
        </Text>
        <Button
          label={`Watch 1 ad for ${SCANS_PER_REWARD} more`}
          icon="play"
          onPress={() => watchAdForScans().catch(() => setAdLoading(false))}
          loading={adLoading}
          testID="unlock-scans"
        />
        <Button
          label={
            pending?.kind === 'photos'
              ? scansLeft > 0
                ? `Scan ${scansLeft}, add the rest unread`
                : 'Add photos without scanning'
              : 'Take photo without scanning'
          }
          variant="dark"
          disabled={adLoading}
          onPress={() => {
            if (pending) resume(pending, scansLeft).catch(() => undefined);
          }}
        />
        <Button label="Not now" variant="text" disabled={adLoading} onPress={() => setPending(null)} />
      </Sheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  actions: { gap: space.xs },
  actionRow: { flexDirection: 'row', gap: space.xs },
  flex: { flex: 1 },
  busy: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 40 },
  chipScroll: { marginHorizontal: -space.md, flexGrow: 0 },
  chips: { paddingHorizontal: space.md, gap: space.xs },
});
