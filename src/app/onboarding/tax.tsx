import { StyleSheet } from 'react-native';

import { formatMoney, numberText } from '@/domain';
import { openTripForm } from '@/features/entry';
import { finishSetup, SETUP_STEPS, TaxRatePicker } from '@/features/setup';
import { useSettingsStore } from '@/store/settingsStore';
import { FlowScreen, Odometer, Sign, Text, space, useColors } from '@/ui';

// 1,000 in the user's currency, in minor units.
const SAMPLE = 100_000;

export default function TaxRateScreen() {
  const colors = useColors();
  const settings = useSettingsStore((state) => state.settings);
  const go = (then?: () => void) => finishSetup(then).catch(() => undefined);

  return (
    <FlowScreen
      step={2}
      steps={SETUP_STEPS}
      heading="What is your tax rate?"
      lead="A rough figure is fine. It is only used to estimate what your deductions are worth."
      primary={{ label: 'Log my first trip', trailingIcon: 'arrow-right', onPress: () => go(openTripForm), testID: 'onboarding-first-trip' }}
      secondary={{ label: 'Go to the dashboard', onPress: () => go(), testID: 'onboarding-done' }}>
      <TaxRatePicker />
      <Sign style={styles.sign} accessible>
        <Text variant="bodyStrong" color="onMoney">
          {formatMoney(SAMPLE, settings.currency)} of deductions saves you about
        </Text>
        <Odometer value={formatMoney(Math.round((SAMPLE * settings.taxRatePct) / 100), settings.currency)} size={46} color={colors.onMoney} />
        <Text variant="small" color="onMoney">
          at {numberText(settings.taxRatePct)}%
        </Text>
      </Sign>
      <Text variant="small" color="textMuted">
        No account needed. Your trips, receipts and photos are stored on this phone, and MileSnap has no servers to send them to. The app is free and
        shows ads.
      </Text>
    </FlowScreen>
  );
}

const styles = StyleSheet.create({
  sign: { gap: 2, paddingVertical: space.sm },
});
