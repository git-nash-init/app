import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { formatMoney, numberText, parsePercent, REGIONS } from '@/domain';
import { ONBOARDING_STEPS, SkipButton } from '@/features/onboarding';
import { useSettingsStore } from '@/store/settingsStore';
import { Card, Chip, Field, FlowScreen, Text, space } from '@/ui';

const PRESETS = [10, 15, 20, 25, 30, 40];

export default function TaxRateScreen() {
  const settings = useSettingsStore((state) => state.settings);
  const update = useSettingsStore((state) => state.update);
  const [draft, setDraft] = useState(numberText(settings.taxRatePct));
  const [error, setError] = useState<string | null>(null);

  const typical = REGIONS[settings.region].defaultTaxRatePct;
  const options = [...new Set([...PRESETS, typical])].sort((a, b) => a - b);
  const value = parsePercent(draft);
  // 1,000 in the user's currency, in minor units.
  const sample = 100_000;

  const next = async () => {
    if (value === null) {
      setError('Enter a percentage between 0 and 100');
      return;
    }
    await update({ taxRatePct: value });
    router.push('/onboarding/privacy');
  };

  return (
    <FlowScreen
      step={4}
      steps={ONBOARDING_STEPS}
      right={<SkipButton />}
      heading="What is your tax rate?"
      lead="Used only to estimate what your deductions are worth. A rough figure is fine, and you can change it any time."
      primary={{ label: 'Continue', trailingIcon: 'arrow-right', onPress: () => next().catch(() => undefined), testID: 'onboarding-next' }}>
      <View style={styles.wrap}>
        {options.map((option) => (
          <Chip
            key={option}
            label={`${numberText(option)}%`}
            selected={value === option}
            onPress={() => {
              setDraft(numberText(option));
              setError(null);
            }}
            testID={`tax-${option}`}
          />
        ))}
      </View>
      <Field
        large
        label="Your marginal income tax rate"
        value={draft}
        onChangeText={(text) => {
          setDraft(text);
          setError(null);
        }}
        keyboardType="decimal-pad"
        suffix="%"
        error={error}
        testID="onboarding-tax-rate"
      />
      {value !== null ? (
        <Card>
          <Text variant="small" color="textMuted">
            At {numberText(value)}%, {formatMoney(sample, settings.currency)} of deductions saves you about{' '}
            {formatMoney(Math.round((sample * value) / 100), settings.currency)} in tax.
          </Text>
        </Card>
      ) : null}
    </FlowScreen>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xs },
});
