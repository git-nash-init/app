import { router } from 'expo-router';
import { View } from 'react-native';

import { FREE_SCANS_PER_DAY } from '@/ads/gating';
import { ONBOARDING_STEPS, PointRow, SkipButton } from '@/features/onboarding';
import { FlowScreen, space } from '@/ui';

export default function PrivacyScreen() {
  return (
    <FlowScreen
      step={5}
      steps={ONBOARDING_STEPS}
      right={<SkipButton />}
      heading="Private by design"
      lead="No account and no sign-up. Here is what MileSnap asks for, and when."
      primary={{ label: 'Continue', trailingIcon: 'arrow-right', onPress: () => router.push('/onboarding/ready'), testID: 'onboarding-next' }}>
      <View style={{ gap: space.lg }}>
        <PointRow
          icon="cellphone-lock"
          title="Your log stays on this phone"
          body="Trips, receipts and photos are stored on the device. MileSnap has no servers to send them to."
        />
        <PointRow
          icon="camera-outline"
          title="Camera, when you scan"
          body="Asked the first time you photograph a receipt. The text is read on the phone, not uploaded."
        />
        <PointRow
          icon="crosshairs-gps"
          title="Location, only for the trip timer"
          body="Asked if you start a GPS trip. It measures distance while the app is open and is never tracked in the background."
        />
        <PointRow
          icon="play-box-outline"
          title="Free, with ads"
          body={`A small banner on two pages, and one short ad to export a report or scan more than ${FREE_SCANS_PER_DAY} receipts a day. Where the law requires it, you choose how ads use your data.`}
        />
      </View>
    </FlowScreen>
  );
}
