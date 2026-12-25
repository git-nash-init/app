import { router } from 'expo-router';
import { View } from 'react-native';

import { confirmLeaveTrip, TRIP_STEPS } from '@/features/tripFlow';
import { useTripDraft } from '@/store/tripDraftStore';
import { ChoiceCard, DateField, FlowScreen, space } from '@/ui';

export default function TripPurposeScreen() {
  const purpose = useTripDraft((state) => state.purpose);
  const date = useTripDraft((state) => state.date);
  const patch = useTripDraft((state) => state.patch);

  return (
    <FlowScreen
      step={1}
      steps={TRIP_STEPS}
      onBack={null}
      onClose={confirmLeaveTrip}
      heading="What kind of trip was it?"
      lead="Only business trips count towards your mileage deduction."
      primary={{ label: 'Continue', trailingIcon: 'arrow-right', onPress: () => router.push('/trip/new/route'), testID: 'trip-next' }}>
      <View accessibilityRole="radiogroup" style={{ gap: space.sm }}>
        <ChoiceCard
          title="Business"
          body="Client visits, deliveries, supply runs, travel between jobs"
          selected={purpose === 'business'}
          onPress={() => patch({ purpose: 'business' })}
          testID="purpose-business"
        />
        <ChoiceCard
          title="Personal"
          body="Kept in your log for a complete record, not deducted"
          selected={purpose === 'personal'}
          onPress={() => patch({ purpose: 'personal' })}
          testID="purpose-personal"
        />
      </View>
      <DateField label="Date of the trip" value={date} onChange={(value) => patch({ date: value })} />
    </FlowScreen>
  );
}
