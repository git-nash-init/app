import { router } from 'expo-router';

import { RateSettings, RegionPicker, SETUP_STEPS } from '@/features/setup';
import { useSettingsStore } from '@/store/settingsStore';
import { FlowScreen } from '@/ui';

export default function RegionAndRateScreen() {
  const region = useSettingsStore((state) => state.settings.region);
  return (
    <FlowScreen
      step={1}
      steps={SETUP_STEPS}
      heading="Where do you work?"
      lead={region === 'IN' ? 'This sets how your work driving is counted.' : 'This sets what each business mile is worth.'}
      primary={{ label: 'Continue', trailingIcon: 'arrow-right', onPress: () => router.push('/onboarding/tax'), testID: 'onboarding-next' }}>
      <RegionPicker />
      <RateSettings />
    </FlowScreen>
  );
}
