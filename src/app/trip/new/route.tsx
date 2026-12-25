import { router } from 'expo-router';
import { useMemo, useState } from 'react';

import { checkDistance, effectiveSchedule, formatMoney, previewDeduction } from '@/domain';
import { describeRate, describeRateSource } from '@/features/rates';
import { confirmLeaveTrip, TRIP_STEPS } from '@/features/tripFlow';
import { useDataStore } from '@/store/dataStore';
import { useSettingsStore } from '@/store/settingsStore';
import { useTripDraft } from '@/store/tripDraftStore';
import { Card, Field, FlowScreen, Text, space } from '@/ui';

export default function TripRouteScreen() {
  const settings = useSettingsStore((state) => state.settings);
  const trips = useDataStore((state) => state.trips);
  const draft = useTripDraft();
  const [submitted, setSubmitted] = useState(false);

  const unit = settings.distanceUnit;
  const { metres, error } = checkDistance(draft.distance, unit);
  const schedule = useMemo(() => effectiveSchedule(settings), [settings]);
  const deduction = useMemo(
    () => previewDeduction(trips, { date: draft.date, purpose: draft.purpose, distanceM: metres }, schedule),
    [trips, draft.date, draft.purpose, metres, schedule]
  );
  const business = draft.purpose === 'business';

  const next = () => {
    setSubmitted(true);
    if (!error) router.push('/trip/new/review');
  };

  return (
    <FlowScreen
      step={2}
      steps={TRIP_STEPS}
      onClose={confirmLeaveTrip}
      heading="Where did you go?"
      lead="Places are optional. The distance is what counts."
      primary={{ label: 'Continue', trailingIcon: 'arrow-right', onPress: next, testID: 'trip-next' }}>
      <Field
        large
        label="Distance"
        value={draft.distance}
        onChangeText={(distance) => draft.patch({ distance })}
        keyboardType="decimal-pad"
        placeholder="0.0"
        suffix={unit}
        error={submitted ? error : null}
        helper={draft.source === 'gps' ? 'Measured by GPS. Adjust it if needed.' : undefined}
        testID="trip-distance"
      />
      <Field
        label="From"
        value={draft.startLabel}
        onChangeText={(startLabel) => draft.patch({ startLabel })}
        placeholder="Home office"
        maxLength={80}
        testID="trip-from"
      />
      <Field
        label="To"
        value={draft.endLabel}
        onChangeText={(endLabel) => draft.patch({ endLabel })}
        placeholder="Client site"
        maxLength={80}
        testID="trip-to"
      />

      <Card tone={business ? 'tint' : 'surface'} style={{ gap: space.xxs }} accessible>
        <Text variant="label" color={business ? 'accent' : 'textMuted'}>
          {business ? 'Deduction for this trip' : 'Personal trips are logged, not deducted'}
        </Text>
        {business ? (
          <>
            <Text variant="display" tabular testID="trip-deduction">
              {formatMoney(deduction, settings.currency)}
            </Text>
            <Text variant="small" color="textMuted">
              {describeRateSource(settings, draft.date)}: {describeRate(settings, draft.date)}
            </Text>
          </>
        ) : null}
      </Card>
    </FlowScreen>
  );
}
