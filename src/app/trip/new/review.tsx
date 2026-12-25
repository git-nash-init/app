import { useMemo, useState } from 'react';
import { StyleSheet } from 'react-native';

import { checkDistance, effectiveSchedule, formatDate, formatDistance, formatDuration, formatMoney, previewDeduction, type TripInput } from '@/domain';
import { confirmLeaveTrip, leaveFlow, saveNewTrip, TRIP_STEPS } from '@/features/tripFlow';
import { useDataStore } from '@/store/dataStore';
import { useSettingsStore } from '@/store/settingsStore';
import { useTripDraft } from '@/store/tripDraftStore';
import { Card, Divider, Field, FlowScreen, Line, space } from '@/ui';

export default function TripReviewScreen() {
  const settings = useSettingsStore((state) => state.settings);
  const trips = useDataStore((state) => state.trips);
  const draft = useTripDraft();
  const [saving, setSaving] = useState(false);

  const { metres, error } = checkDistance(draft.distance, settings.distanceUnit);
  const schedule = useMemo(() => effectiveSchedule(settings), [settings]);
  const deduction = useMemo(
    () => previewDeduction(trips, { date: draft.date, purpose: draft.purpose, distanceM: metres }, schedule),
    [trips, draft.date, draft.purpose, metres, schedule]
  );
  const business = draft.purpose === 'business';
  const route = [draft.startLabel.trim(), draft.endLabel.trim()].filter(Boolean).join(' → ');

  const save = async () => {
    if (error) return;
    const input: TripInput = {
      date: draft.date,
      startLabel: draft.startLabel.trim(),
      endLabel: draft.endLabel.trim(),
      purpose: draft.purpose,
      distanceM: metres,
      durationS: draft.durationS,
      source: draft.source,
      notes: draft.notes.trim(),
    };
    setSaving(true);
    const saved = await saveNewTrip(input, deduction, settings.currency);
    setSaving(false);
    if (saved) leaveFlow();
  };

  return (
    <FlowScreen
      step={3}
      steps={TRIP_STEPS}
      onClose={confirmLeaveTrip}
      heading="Check and save"
      lead="Go back to change anything that looks wrong."
      primary={{ label: 'Save trip', icon: 'check', onPress: () => save().catch(() => setSaving(false)), loading: saving, disabled: error !== null, testID: 'trip-save' }}>
      <Card style={styles.summary}>
        <Line label="Purpose" value={business ? 'Business' : 'Personal'} />
        <Line label="Date" value={formatDate(draft.date, { weekday: true })} />
        {route ? <Line label="Route" value={route} /> : null}
        <Line label="Distance" value={formatDistance(metres, settings.distanceUnit)} testID="review-distance" />
        {draft.durationS ? <Line label="Time driving" value={formatDuration(draft.durationS)} /> : null}
        <Divider />
        <Line
          label={business ? 'Deduction' : 'Deduction (personal trip)'}
          value={formatMoney(business ? deduction : 0, settings.currency)}
          strong
          testID="review-deduction"
        />
      </Card>
      <Field
        label="Notes (optional)"
        value={draft.notes}
        onChangeText={(notes) => draft.patch({ notes })}
        placeholder="Purpose of the trip, client or job"
        maxLength={200}
        multiline
        testID="trip-notes"
      />
    </FlowScreen>
  );
}

const styles = StyleSheet.create({
  summary: { gap: space.sm },
});
