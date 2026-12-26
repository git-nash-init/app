import { router } from 'expo-router';

import { RateSettings, RegionPicker, SETUP_STEPS } from '@/features/setup';
import { FlowScreen } from '@/ui';

export default function RegionAndRateScreen() {
  return (
    <FlowScreen
      step={1}
      steps={SETUP_STEPS}
      heading="Where do you work?"
      lead="This sets what each business mile is worth."
      primary={{ label: 'Continue', trailingIcon: 'arrow-right', onPress: () => router.push('/onboarding/tax'), testID: 'onboarding-next' }}>
      <RegionPicker />
      <RateSettings />
    </FlowScreen>
  );
}
