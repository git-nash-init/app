import { router } from 'expo-router';
import { StyleSheet } from 'react-native';

import { numberText, REGIONS, todayIso } from '@/domain';
import { finishOnboarding, ONBOARDING_STEPS } from '@/features/onboarding';
import { startTripFlow } from '@/features/tripFlow';
import { describeRate } from '@/features/rates';
import { useSettingsStore } from '@/store/settingsStore';
import { Card, FlowScreen, Line, ListRow, SectionHeader, space } from '@/ui';

export default function ReadyScreen() {
  const settings = useSettingsStore((state) => state.settings);
  const go = (then?: () => void) => finishOnboarding(then).catch(() => undefined);

  return (
    <FlowScreen
      step={6}
      steps={ONBOARDING_STEPS}
      heading="You're set"
      lead="Log a trip now to see your first deduction. It takes about ten seconds."
      primary={{ label: 'Log your first trip', icon: 'map-marker-plus-outline', onPress: () => go(startTripFlow), testID: 'onboarding-first-trip' }}
      secondary={{ label: 'Go to the dashboard', onPress: () => go(), testID: 'onboarding-done' }}>
      <SectionHeader title="Your setup" />
      <Card style={styles.summary}>
        <Line label="Region" value={settings.region === 'OTHER' ? 'Custom' : REGIONS[settings.region].name} />
        <Line label="Mileage rate" value={describeRate(settings, todayIso()).split(' for the first')[0]} />
        <Line label="Tax rate" value={`${numberText(settings.taxRatePct)}%`} />
      </Card>

      <SectionHeader title="Or start with a receipt" />
      <Card padded={false}>
        <ListRow
          icon="camera-outline"
          title="Scan a receipt"
          subtitle="Opens the Receipts page"
          onPress={() => go(() => router.navigate('/receipts'))}
          chevron
          testID="onboarding-first-receipt"
        />
      </Card>
    </FlowScreen>
  );
}

const styles = StyleSheet.create({
  summary: { gap: space.sm },
});
