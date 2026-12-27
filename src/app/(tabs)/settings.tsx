import { router } from 'expo-router';
import { Linking, StyleSheet } from 'react-native';

import { adUnitIds } from '@/ads/config';
import { showPrivacyOptions } from '@/ads/sdk';
import { useAdsStore } from '@/ads/store';
import { appConfig } from '@/config';
import { seedSampleData } from '@/db/seed';
import { CurrencyAndUnits, RateSettings, RegionPicker, TaxRatePicker } from '@/features/setup';
import { summariseReminders } from '@/domain';
import { usesTwelveHours } from '@/services/reminders';
import { useDataStore } from '@/store/dataStore';
import { useRemindersStore } from '@/store/remindersStore';
import { useSettingsStore } from '@/store/settingsStore';
import { Button, Card, Divider, ListRow, ROW_INSET, SceneArt, Screen, SectionHeader, Text, confirm, notify, space, toast } from '@/ui';

export default function SettingsScreen() {
  const settings = useSettingsStore((state) => state.settings);
  const privacyOptionsRequired = useAdsStore((state) => state.privacyOptionsRequired);
  const entryCount = useDataStore((state) => state.trips.length + state.receipts.length + state.income.length);
  const vehicles = useDataStore((state) => state.vehicles);
  const clients = useDataStore((state) => state.clients).filter((client) => !client.retired);
  const regularCount = useDataStore((state) => state.savedTrips.length);
  const reminders = useRemindersStore((state) => state.reminders);
  const vehicleNames = vehicles
    .filter((vehicle) => !vehicle.retired)
    .map((vehicle) => vehicle.name)
    .join(', ');

  const openPrivacyPolicy = () => {
    if (!appConfig.privacyPolicyUrl) return;
    Linking.openURL(appConfig.privacyPolicyUrl).catch(() => notify('Could not open the link', 'Check that a browser is installed and try again.'));
  };

  const openPrivacyChoices = () => {
    showPrivacyOptions().catch(() => notify('Privacy choices are unavailable', 'Connect to the internet and try again.'));
  };

  const deleteEverything = async () => {
    const ok = await confirm({
      title: 'Delete everything you logged?',
      message: `This permanently removes ${entryCount} ${entryCount === 1 ? 'entry' : 'entries'}, every receipt photo, and your vehicles, clients, saved trips and money owed from this device. This cannot be undone.`,
      confirmLabel: 'Delete everything',
      destructive: true,
    });
    if (!ok) return;
    try {
      await useDataStore.getState().wipe();
      toast('All data deleted');
    } catch {
      notify('Could not delete', 'Your data was not deleted. Please try again.');
    }
  };

  const loadSamples = async () => {
    await seedSampleData(settings);
    await useDataStore.getState().load();
    toast('Sample data added');
  };

  return (
    <Screen title="Settings" hero={<SceneArt scene="home" ratio={1.9} />}>
      <SectionHeader title="Where you work" />
      <RegionPicker />

      <SectionHeader title={settings.region === 'IN' ? 'How driving counts' : 'Mileage rate'} />
      <RateSettings key={settings.region} />

      <SectionHeader title="Your records" />
      <Card padded={false}>
        <ListRow
          icon="car"
          title="Vehicles and odometer"
          subtitle={vehicleNames || 'Car, van, motorbike or bicycle'}
          onPress={() => router.push('/vehicles')}
          chevron
          testID="open-vehicles"
        />
        <Divider inset={ROW_INSET} />
        <ListRow
          icon="account-group"
          title="Clients and jobs"
          subtitle={clients.map((client) => client.name).join(', ') || 'A separate report for each one'}
          onPress={() => router.push('/clients')}
          chevron
          testID="open-clients"
        />
        <Divider inset={ROW_INSET} />
        <ListRow
          icon="repeat"
          title="Regular trips and places"
          subtitle={regularCount > 0 ? `${regularCount} ${regularCount === 1 ? 'trip' : 'trips'} to log with one tap` : 'Log a trip you drive often with one tap'}
          onPress={() => router.push('/regular')}
          chevron
          testID="open-regular"
        />
        <Divider inset={ROW_INSET} />
        <ListRow
          icon="bell"
          title="Reminders"
          subtitle={summariseReminders(reminders, usesTwelveHours())}
          onPress={() => router.push('/reminders')}
          chevron
          testID="open-reminders"
        />
      </Card>

      <SectionHeader title="Tax rate" />
      <TaxRatePicker key={`tax-${settings.region}`} />
      <Text variant="small" color="textMuted">
        Only used to estimate what your deductions are worth.
      </Text>

      {/* With a custom rate these sit next to the rate itself, above. */}
      {(settings.rateMode === 'regional' || settings.region === 'IN') ? (
        <>
          <SectionHeader title="Currency and units" />
          <CurrencyAndUnits />
        </>
      ) : null}
      <Text variant="small" color="textMuted">
        Changing the currency relabels your totals. It does not convert amounts you have already logged.
      </Text>

      <SectionHeader title="Privacy" />
      <Card padded={false}>
        <ListRow icon="lock" title="Your log stays on this phone" subtitle="No account and no MileSnap servers" />
        {privacyOptionsRequired ? (
          <>
            <Divider inset={ROW_INSET} />
            <ListRow icon="shield-account" title="Ad privacy choices" subtitle="Change your consent for ads" onPress={openPrivacyChoices} chevron testID="privacy-choices" />
          </>
        ) : null}
        {appConfig.privacyPolicyUrl ? (
          <>
            <Divider inset={ROW_INSET} />
            <ListRow icon="file-document" title="Privacy policy" subtitle="Opens in your browser" onPress={openPrivacyPolicy} chevron />
          </>
        ) : null}
        <Divider inset={ROW_INSET} />
        <ListRow icon="restart" title="Run setup again" subtitle="Region, mileage rate and tax rate" onPress={() => router.push('/onboarding')} chevron testID="replay-setup" />
      </Card>

      <SectionHeader title="Your data" />
      <Card padded={false}>
        <ListRow icon="content-save" title="Backup and restore" subtitle="Keep a copy off this phone" onPress={() => router.push('/backup')} chevron testID="open-backup" />
      </Card>
      <Button label="Make a tax report" icon="file-document" variant="dark" onPress={() => router.push('/export')} />
      <Button
        label="Delete everything I logged"
        icon="trash-can-outline"
        variant="danger"
        onPress={() => deleteEverything().catch(() => undefined)}
        disabled={entryCount + vehicles.length + clients.length + regularCount === 0}
        testID="delete-all"
      />
      <Text variant="small" color="textMuted">
        Uninstalling MileSnap also deletes everything. Save a backup first.
      </Text>

      {__DEV__ ? (
        <>
          <SectionHeader title="Developer" />
          <Button label="Add sample data" icon="database-plus" variant="outlined" onPress={() => loadSamples().catch(() => undefined)} />
          <Text variant="small" color="textMuted">
            Shown in development builds only. Ads: {adUnitIds.test ? 'Google test units' : 'production units'}.
          </Text>
        </>
      ) : null}

      <Text variant="small" color="textMuted" style={styles.version}>
        MileSnap {appConfig.version}
        {appConfig.supportEmail ? `, ${appConfig.supportEmail}` : ''}. Estimates only, not tax advice.
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  version: { marginTop: space.md },
});
