import { router } from 'expo-router';
import { useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';

import { adUnitIds } from '@/ads/config';
import { showPrivacyOptions } from '@/ads/sdk';
import { useAdsStore } from '@/ads/store';
import { appConfig } from '@/config';
import { seedSampleData } from '@/db/seed';
import {
  CURRENCIES,
  currencySymbol,
  formatDate,
  numberText,
  parsePercent,
  parseRate,
  RATES_REVIEWED_ON,
  REGION_ORDER,
  REGIONS,
  todayIso,
  unitLabel,
  type DistanceUnit,
  type RateMode,
} from '@/domain';
import { startExportFlow } from '@/features/exportFlow';
import { describeRate, describeRateSource } from '@/features/rates';
import { useDataStore } from '@/store/dataStore';
import { useSettingsStore } from '@/store/settingsStore';
import {
  Button,
  Card,
  Chip,
  Divider,
  Field,
  ListRow,
  ROW_INSET,
  Screen,
  SectionHeader,
  Segmented,
  Text,
  confirm,
  notify,
  space,
  toast,
} from '@/ui';

export default function SettingsScreen() {
  const settings = useSettingsStore((state) => state.settings);
  const update = useSettingsStore((state) => state.update);
  const applyRegion = useSettingsStore((state) => state.applyRegion);
  const privacyOptionsRequired = useAdsStore((state) => state.privacyOptionsRequired);
  const entryCount = useDataStore((state) => state.trips.length + state.receipts.length);

  // Typed values are committed when the field loses focus, so half-typed numbers never reach the totals.
  const [rateDraft, setRateDraft] = useState<string | null>(null);
  const [taxDraft, setTaxDraft] = useState<string | null>(null);
  const [rateError, setRateError] = useState<string | null>(null);
  const [taxError, setTaxError] = useState<string | null>(null);

  const preset = REGIONS[settings.region];
  const today = todayIso();
  const unit = settings.distanceUnit;

  const commitRate = () => {
    if (rateDraft === null) return;
    const value = parseRate(rateDraft);
    if (value === null) {
      setRateError(`Enter an amount per ${unitLabel(unit, 'long').replace(/s$/, '')}, such as 0.50`);
      return;
    }
    setRateError(null);
    setRateDraft(null);
    update({ customRate: value }).catch(() => undefined);
  };

  const commitTax = () => {
    if (taxDraft === null) return;
    const value = parsePercent(taxDraft);
    if (value === null) {
      setTaxError('Enter a percentage between 0 and 100');
      return;
    }
    setTaxError(null);
    setTaxDraft(null);
    update({ taxRatePct: value }).catch(() => undefined);
  };

  const openPrivacyPolicy = () => {
    if (!appConfig.privacyPolicyUrl) return;
    Linking.openURL(appConfig.privacyPolicyUrl).catch(() =>
      notify('Could not open the link', 'Check that a browser is installed and try again.')
    );
  };

  const openPrivacyChoices = () => {
    showPrivacyOptions().catch(() => notify('Privacy choices are unavailable', 'Connect to the internet and try again.'));
  };

  const deleteEverything = async () => {
    const ok = await confirm({
      title: 'Delete all trips and receipts?',
      message: `This permanently removes ${entryCount} ${entryCount === 1 ? 'entry' : 'entries'} and every receipt photo from this device. This cannot be undone.`,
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
    <Screen title="Settings" subtitle="Region, rates and privacy">
      <SectionHeader title="Region" />
      <Card style={styles.block}>
        <View style={styles.wrap}>
          {REGION_ORDER.map((code) => (
            <Chip
              key={code}
              label={code === 'OTHER' ? 'Other' : REGIONS[code].name}
              selected={settings.region === code}
              onPress={() => {
                if (settings.region !== code) applyRegion(code).catch(() => undefined);
              }}
            />
          ))}
        </View>
        <Text variant="small" color="textMuted">
          {preset.schedule
            ? `Uses ${preset.authority} rates, ${preset.currency} and ${unitLabel(preset.distanceUnit, 'long')} by default.`
            : 'Set your own rate, currency and distance unit below.'}
        </Text>
      </Card>

      <SectionHeader title="Mileage rate" />
      <Card style={styles.block}>
        {preset.schedule ? (
          <Segmented<RateMode>
            label="Rate source"
            value={settings.rateMode}
            onChange={(rateMode) => update({ rateMode }).catch(() => undefined)}
            options={[
              { value: 'regional', label: `${preset.authority} rate` },
              { value: 'custom', label: 'Custom rate' },
            ]}
          />
        ) : null}
        {settings.rateMode === 'regional' && preset.schedule ? (
          <View style={styles.rate}>
            <Text variant="title" tabular testID="current-rate">
              {describeRate(settings, today)}
            </Text>
            <Text variant="small" color="textMuted">
              {describeRateSource(settings, today)}. Each trip uses the rate in force on its date. Rates last checked{' '}
              {formatDate(RATES_REVIEWED_ON, { year: true })}; if {preset.authority} has announced a newer one, switch to a custom
              rate until the app is updated.
            </Text>
          </View>
        ) : (
          <Field
            label={`Rate per ${unitLabel(unit, 'long').replace(/s$/, '')}`}
            value={rateDraft ?? numberText(settings.customRate)}
            onChangeText={setRateDraft}
            onBlur={commitRate}
            onSubmitEditing={commitRate}
            keyboardType="decimal-pad"
            prefix={currencySymbol(settings.currency)}
            suffix={`/${unit}`}
            error={rateError}
            helper="Applied to every business trip."
            testID="custom-rate"
          />
        )}
      </Card>

      <SectionHeader title="Currency and units" />
      <Card style={styles.block}>
        <View style={styles.wrap}>
          {CURRENCIES.map((code) => (
            <Chip
              key={code}
              label={`${code} ${currencySymbol(code)}`}
              selected={settings.currency === code}
              onPress={() => update({ currency: code }).catch(() => undefined)}
            />
          ))}
        </View>
        <Segmented<DistanceUnit>
          label="Distance unit"
          value={unit}
          onChange={(distanceUnit) => update({ distanceUnit }).catch(() => undefined)}
          options={[
            { value: 'mi', label: 'Miles' },
            { value: 'km', label: 'Kilometres' },
          ]}
        />
        <Text variant="small" color="textMuted">
          Changing the currency relabels your totals. It does not convert amounts you have already logged.
        </Text>
      </Card>

      <SectionHeader title="Savings estimate" />
      <Card style={styles.block}>
        <Field
          label="Your tax rate"
          value={taxDraft ?? numberText(settings.taxRatePct)}
          onChangeText={setTaxDraft}
          onBlur={commitTax}
          onSubmitEditing={commitTax}
          keyboardType="decimal-pad"
          suffix="%"
          error={taxError}
          helper="Your marginal income tax rate. Used only to estimate what your deductions are worth."
          testID="tax-rate"
        />
      </Card>

      <SectionHeader title="Privacy" />
      <Card padded={false}>
        <ListRow
          icon="cellphone-lock"
          title="Your log stays on this device"
          subtitle="No account and no MileSnap servers"
        />
        {privacyOptionsRequired ? (
          <>
            <Divider inset={ROW_INSET} />
            <ListRow
              icon="shield-account-outline"
              title="Ad privacy choices"
              subtitle="Change your consent for personalised ads"
              onPress={openPrivacyChoices}
              chevron
              testID="privacy-choices"
            />
          </>
        ) : null}
        {appConfig.privacyPolicyUrl ? (
          <>
            <Divider inset={ROW_INSET} />
            <ListRow icon="file-document-outline" title="Privacy policy" subtitle="Opens in your browser" onPress={openPrivacyPolicy} chevron />
          </>
        ) : null}
      </Card>

      <SectionHeader title="Setup" />
      <Card padded={false}>
        <ListRow
          icon="restart"
          title="Replay setup"
          subtitle="Region, mileage rate and tax rate"
          onPress={() => router.push('/onboarding')}
          chevron
          testID="replay-setup"
        />
      </Card>

      <SectionHeader title="Your data" />
      <Card style={styles.block}>
        <Button label="Export tax report" icon="file-export-outline" variant="tonal" onPress={startExportFlow} />
        <Button
          label="Delete all trips and receipts"
          icon="trash-can-outline"
          variant="danger"
          onPress={() => deleteEverything().catch(() => undefined)}
          disabled={entryCount === 0}
          testID="delete-all"
        />
        <Text variant="small" color="textMuted">
          Uninstalling MileSnap also deletes everything. Export a report first if you need a copy.
        </Text>
      </Card>

      {__DEV__ ? (
        <>
          <SectionHeader title="Developer" />
          <Card style={styles.block}>
            <Button label="Add sample data" icon="database-plus-outline" variant="outlined" onPress={() => loadSamples().catch(() => undefined)} />
            <Text variant="small" color="textMuted">
              Shown in development builds only. Ads: {adUnitIds.test ? 'Google test units' : 'production units'}.
            </Text>
          </Card>
        </>
      ) : null}

      <Text variant="small" color="textMuted" align="center">
        MileSnap {appConfig.version}
        {appConfig.supportEmail ? ` · ${appConfig.supportEmail}` : ''}
        {'\n'}Estimates only, not tax advice.
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  block: { gap: space.sm },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xs },
  rate: { gap: space.xxs },
});
