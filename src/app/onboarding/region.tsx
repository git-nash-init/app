import { router } from 'expo-router';
import { View } from 'react-native';

import { REGION_ORDER, REGIONS, unitLabel, type RegionCode } from '@/domain';
import { ONBOARDING_STEPS, SkipButton } from '@/features/onboarding';
import { useSettingsStore } from '@/store/settingsStore';
import { ChoiceCard, FlowScreen, space } from '@/ui';

function describe(code: RegionCode): string {
  const preset = REGIONS[code];
  if (!preset.schedule) return 'Set your own rate, currency and distance unit';
  return `${preset.rateName} · ${preset.currency} · ${unitLabel(preset.distanceUnit, 'long')}`;
}

export default function RegionScreen() {
  const region = useSettingsStore((state) => state.settings.region);
  const applyRegion = useSettingsStore((state) => state.applyRegion);

  return (
    <FlowScreen
      step={2}
      steps={ONBOARDING_STEPS}
      right={<SkipButton />}
      heading="Where do you work?"
      lead="This sets your mileage rate, currency and units. You can change it later in Settings."
      primary={{ label: 'Continue', trailingIcon: 'arrow-right', onPress: () => router.push('/onboarding/rate'), testID: 'onboarding-next' }}>
      <View accessibilityRole="radiogroup" style={{ gap: space.sm }}>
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
    </FlowScreen>
  );
}
