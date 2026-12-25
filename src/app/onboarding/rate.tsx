import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import {
  CURRENCIES,
  currencySymbol,
  formatDate,
  numberText,
  parseRate,
  RATES_REVIEWED_ON,
  REGIONS,
  todayIso,
  unitLabel,
  type DistanceUnit,
  type RateMode,
} from '@/domain';
import { ONBOARDING_STEPS, SkipButton } from '@/features/onboarding';
import { describeRate, describeRateSource } from '@/features/rates';
import { useSettingsStore } from '@/store/settingsStore';
import { Card, Chip, Field, FlowScreen, Segmented, Text, space } from '@/ui';

export default function RateScreen() {
  const settings = useSettingsStore((state) => state.settings);
  const update = useSettingsStore((state) => state.update);
  const [rateDraft, setRateDraft] = useState<string | null>(null);
  const [rateError, setRateError] = useState<string | null>(null);

  const preset = REGIONS[settings.region];
  const official = settings.rateMode === 'regional' && preset.schedule !== null;
  const unit = settings.distanceUnit;
  const perUnit = unitLabel(unit, 'long').replace(/s$/, '');
  const today = todayIso();

  const next = async () => {
    if (!official) {
      const value = parseRate(rateDraft ?? numberText(settings.customRate));
      if (value === null) {
        setRateError(`Enter an amount per ${perUnit}, such as 0.50`);
        return;
      }
      await update({ customRate: value });
    }
    router.push('/onboarding/tax');
  };

  return (
    <FlowScreen
      step={3}
      steps={ONBOARDING_STEPS}
      right={<SkipButton />}
      heading="Your mileage rate"
      lead={
        preset.schedule
          ? `Every business trip is priced at the ${preset.authority} rate for its date. No sums needed.`
          : 'Choose the currency, unit and rate that every business trip is priced at.'
      }
      primary={{ label: 'Continue', trailingIcon: 'arrow-right', onPress: () => next().catch(() => undefined), testID: 'onboarding-next' }}>
      {preset.schedule ? (
        <Segmented<RateMode>
          label="Rate source"
          value={settings.rateMode}
          onChange={(rateMode) => update({ rateMode }).catch(() => undefined)}
          options={[
            { value: 'regional', label: `${preset.authority} rate` },
            { value: 'custom', label: 'My own rate' },
          ]}
        />
      ) : null}

      {official ? (
        <Card tone="tint" style={styles.block}>
          <Text variant="label" color="accent">
            {describeRateSource(settings, today)}
          </Text>
          <Text variant="headline" tabular testID="onboarding-rate">
            {describeRate(settings, today)}
          </Text>
          <Text variant="small" color="textMuted">
            Rates were last checked on {formatDate(RATES_REVIEWED_ON, { year: true })}. When {preset.authority} changes the rate, MileSnap
            applies the new one from its start date.
          </Text>
        </Card>
      ) : (
        <View style={styles.block}>
          <Text variant="smallStrong" color="textMuted">
            Currency
          </Text>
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
          <Field
            large
            label={`Rate per ${perUnit}`}
            value={rateDraft ?? numberText(settings.customRate)}
            onChangeText={(text) => {
              setRateDraft(text);
              setRateError(null);
            }}
            keyboardType="decimal-pad"
            prefix={currencySymbol(settings.currency)}
            suffix={`/${unit}`}
            error={rateError}
            helper="Use the rate your tax authority or client allows."
            testID="onboarding-custom-rate"
          />
        </View>
      )}
    </FlowScreen>
  );
}

const styles = StyleSheet.create({
  block: { gap: space.sm },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xs },
});
