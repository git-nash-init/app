import { useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { BackupError } from '@/db/backup';
import { restoreBackup, shareBackup, type Progress } from '@/services/backup';
import { useDataStore } from '@/store/dataStore';
import { ActionCard, Card, FlowScreen, SceneArt, Text, notify, space, useColors } from '@/ui';

const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;

export default function BackupScreen() {
  const colors = useColors();
  const count = useDataStore((state) => state.trips.length + state.receipts.length + state.income.length + state.vehicles.length + state.clients.length + state.loans.length);
  const [busy, setBusy] = useState<string | null>(null);

  const run = async (task: (onProgress: Progress) => Promise<void>, start: string) => {
    if (busy) return;
    setBusy(start);
    try {
      await task((done, total) => setBusy(`Photo ${done + 1} of ${total}`));
    } finally {
      setBusy(null);
    }
  };

  const save = (onProgress: Progress) =>
    shareBackup(onProgress).catch(() => notify('Backup failed', 'The file could not be made. Free up some storage and try again.'));

  const restore = async (onProgress: Progress) => {
    try {
      const outcome = await restoreBackup(onProgress);
      if (outcome.status === 'cancelled') return;
      const parts = [
        outcome.added > 0 ? `${plural(outcome.added, 'entry', 'entries')} added.` : 'Everything in this backup is already on your phone.',
        outcome.added > 0 && outcome.alreadyThere > 0 ? `${plural(outcome.alreadyThere, 'was', 'were')} already here and stayed as they are.` : '',
        outcome.photosMissing > 0 ? `${plural(outcome.photosMissing, 'photo was', 'photos were')} missing from the file.` : '',
        outcome.rejected > 0 ? `${plural(outcome.rejected, 'entry was', 'entries were')} damaged and left out.` : '',
      ];
      notify(outcome.added > 0 ? 'Backup restored' : 'Nothing to add', parts.filter(Boolean).join(' '));
    } catch (error) {
      notify('Could not restore', error instanceof BackupError ? error.message : 'Nothing was changed. Free up some storage and try again.');
    }
  };

  return (
    <FlowScreen title="Backup" hero={<SceneArt scene="home" ratio={2.3} />}>
      <Text color="textMuted">Your log lives only on this phone. If the phone is lost, so is the log, unless you have a backup.</Text>
      <ActionCard
        tone="paint"
        icon="content-save"
        title="Save a backup"
        body="One file with everything, photos included"
        onPress={() => run(save, 'Packing your log').catch(() => undefined)}
        disabled={busy !== null || count === 0}
        testID="backup-save"
      />
      <ActionCard
        tone="ink"
        icon="backup-restore"
        title="Restore a backup"
        body="Adds what is missing. Nothing is overwritten."
        onPress={() => run(restore, 'Reading the backup').catch(() => undefined)}
        disabled={busy !== null}
        testID="backup-restore"
      />
      {busy ? (
        <View style={styles.busy} accessibilityLiveRegion="polite">
          <ActivityIndicator color={colors.text} />
          <Text variant="small" color="textMuted">
            {busy}
          </Text>
        </View>
      ) : null}
      <Card style={styles.notes}>
        <Text variant="bodyStrong">Before you save it</Text>
        <Text variant="small" color="textMuted">
          Keep it somewhere other than this phone, such as Google Drive or your email. The file is not locked with a password: anyone who has it can read your trips, see your receipts and see who owes whom.
        </Text>
      </Card>
    </FlowScreen>
  );
}

const styles = StyleSheet.create({
  busy: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 40 },
  notes: { gap: space.xxs },
});
