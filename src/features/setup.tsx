import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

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
  type RegionCode,
} from '@/domain';
import { describeRate, describeRateSource } from '@/features/rates';
import { useOnboardingStore } from '@/store/onboardingStore';
import { useSettingsStore } from '@/store/settingsStore';
import { Chip, ChoiceCard, Field, Segmented, Sign, Text, space } from '@/ui';

/** Region, rate and tax inputs, shared by first-run setup and Settings. */

export const SETUP_STEPS = 2;

/**
 * Marks setup as seen and leaves it. Works for the first run (setup is the only page)
 * and for a replay from Settings (setup sits on top of the tabs).
 */
export async function finishSetup(then?: () => void): Promise<void> {
  await useOnboardingStore.getState().complete();
  if (router.canDismiss()) router.dismissAll();
  router.replace('/');
  then?.();
}

function describe(code: RegionCode): string {
  const preset = REGIONS[code];
  if (code === 'IN') return 'Actual costs or your own rate, INR, kilometres';
  if (!preset.schedule) return 'Set your own rate, currency and units';
  return `${preset.authority} rate, ${preset.currency}, ${unitLabel(preset.distanceUnit, 'long')}`;
}

export function RegionPicker() {
  const region = useSettingsStore((state) => state.settings.region);
  const applyRegion = useSettingsStore((state) => state.applyRegion);
  return (
    <View accessibilityRole="radiogroup" style={styles.list}>
      {REGION_ORDER.map((code) => (
        <ChoiceCard
          key={code}
          title={code === 'OTHER' ? 'Somewhere else' : REGIONS[code].name}
          body={describe(code)}
          selected={region === code}
          onPress={() => {
            if (region !== code) applyRegion(code).catch(() => undefined);
          }}
          testID={`region-${code}`}
        />
      ))}
    </View>
  );
}

/** The mileage rate in force, or the fields to set one's own. Values are stored when a field loses focus. */
export function RateSettings() {
  const settings = useSettingsStore((state) => state.settings);
  const update = useSettingsStore((state) => state.update);
  const [draft, setDraft] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const preset = REGIONS[settings.region];
  const official = settings.rateMode === 'regional';
  const unit = settings.distanceUnit;
  const perUnit = unitLabel(unit, 'long').replace(/s$/, '');
  const today = todayIso();

  const commit = () => {
    if (draft === null) return;
    const value = parseRate(draft);
    if (value === null) {
      setError(`Enter an amount per ${perUnit}, such as ${settings.currency === 'INR' ? '10' : '0.50'}`);
      return;
    }
    setError(null);
    setDraft(null);
    update({ customRate: value }).catch(() => undefined);
  };

  return (
    <View style={styles.block}>
      {settings.region === 'IN' ? (
        <>
          <View accessibilityRole="radiogroup" style={styles.list}>
            <ChoiceCard
              title="My actual costs"
              body="The work share of your fuel and upkeep receipts"
              selected={settings.rateMode === 'actual'}
              onPress={() => update({ rateMode: 'actual' }).catch(() => undefined)}
              testID="rate-actual"
            />
            <ChoiceCard
              title="My own rate per km"
              body="For example, what a client pays you"
              selected={settings.rateMode === 'custom'}
              onPress={() => update({ rateMode: 'custom' }).catch(() => undefined)}
              testID="rate-custom"
            />
          </View>
          <Text variant="small" color="textMuted">
            India has no official rate per km for self-employed people, so neither is an official figure. If you pay tax on a fixed share of your
            income (the presumptive scheme), vehicle costs cannot be claimed as well. Check with a chartered accountant.
          </Text>
        </>
      ) : null}
      {preset.schedule ? (
        <Segmented<RateMode>
          label="Rate source"
          value={settings.rateMode}
          onChange={(rateMode) => update({ rateMode }).catch(() => undefined)}
          options={[
            { value: 'regional', label: `${preset.authority} rate`, testID: 'rate-official' },
            { value: 'custom', label: 'My own rate', testID: 'rate-custom' },
          ]}
        />
      ) : null}
      {official ? (
        <>
          <Sign tone="warning" style={styles.sign} accessible>
            <Text variant="headline" color="onPrimary" tabular testID="current-rate">
              {describeRate(settings, today)}
            </Text>
            <Text variant="small" color="onPrimary">
              {describeRateSource(settings, today)}
            </Text>
          </Sign>
          <Text variant="small" color="textMuted">
            Each trip uses the rate in force on its date. Rates last checked {formatDate(RATES_REVIEWED_ON, { year: true })}; if {preset.authority}{' '}
            has announced a newer one, use your own rate until the app is updated.
          </Text>
        </>
      ) : settings.rateMode === 'actual' ? null : (
        <>
          <Field
            large
            label={`Rate per ${perUnit}`}
            value={draft ?? (settings.customRate > 0 ? numberText(settings.customRate) : '')}
            placeholder="0"
            onChangeText={(text) => {
              setDraft(text);
              setError(null);
            }}
            onBlur={commit}
            onSubmitEditing={commit}
            keyboardType="decimal-pad"
            prefix={currencySymbol(settings.currency)}
            error={error}
            helper={settings.region === 'IN' ? 'A scooter and a car can each have their own rate, under Vehicles.' : 'Use the rate your tax authority or client allows.'}
            testID="custom-rate"
          />
          {settings.region === 'IN' ? null : <CurrencyAndUnits />}
        </>
      )}
    </View>
  );
}

export function CurrencyAndUnits() {
  const settings = useSettingsStore((state) => state.settings);
  const update = useSettingsStore((state) => state.update);
  return (
    <View style={styles.block}>
      <View style={styles.wrap}>
        {CURRENCIES.map((code) => (
          <Chip
            key={code}
            label={`${code} ${currencySymbol(code)}`}
            selected={settings.currency === code}
            onPress={() => update({ currency: code }).catch(() => undefined)}
            testID={`currency-${code}`}
          />
        ))}
      </View>
      <Segmented<DistanceUnit>
        label="Distance unit"
        value={settings.distanceUnit}
        onChange={(distanceUnit) => update({ distanceUnit }).catch(() => undefined)}
        options={[
          { value: 'mi', label: 'Miles' },
          { value: 'km', label: 'Kilometres' },
        ]}
      />
    </View>
  );
}

const PRESETS = [10, 15, 20, 25, 30, 40];
// The slabs of India's new tax regime. Many self-employed people there owe nothing, hence the zero.
const PRESETS_INDIA = [0, 5, 10, 15, 20, 25, 30];

export function TaxRatePicker() {
  const settings = useSettingsStore((state) => state.settings);
  const update = useSettingsStore((state) => state.update);
  const [draft, setDraft] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const typical = REGIONS[settings.region].defaultTaxRatePct;
  const options = [...new Set([...(settings.region === 'IN' ? PRESETS_INDIA : PRESETS), typical])].sort((a, b) => a - b);

  const commit = () => {
    if (draft === null) return;
    const value = parsePercent(draft);
    if (value === null) {
      setError('Enter a percentage between 0 and 100');
      return;
    }
    setError(null);
    setDraft(null);
    update({ taxRatePct: value }).catch(() => undefined);
  };

  return (
    <View style={styles.block}>
      <View style={styles.wrap}>
        {options.map((option) => (
          <Chip
            key={option}
            label={`${numberText(option)}%`}
            selected={draft === null && settings.taxRatePct === option}
            onPress={() => {
              setDraft(null);
              setError(null);
              update({ taxRatePct: option }).catch(() => undefined);
            }}
            testID={`tax-${option}`}
          />
        ))}
      </View>
      <Field
        label="Or type your rate"
        value={draft ?? numberText(settings.taxRatePct)}
        onChangeText={(text) => {
          setDraft(text);
          setError(null);
        }}
        onBlur={commit}
        onSubmitEditing={commit}
        keyboardType="decimal-pad"
        suffix="%"
        error={error}
        testID="tax-rate"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: space.xs },
  block: { gap: space.sm },
  sign: { gap: space.xxs },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xs },
});
