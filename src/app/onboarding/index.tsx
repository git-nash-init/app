import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { finishOnboarding, ONBOARDING_STEPS, PointRow } from '@/features/onboarding';
import { FlowScreen, Glass, Text, space, useColors } from '@/ui';

export default function WelcomeScreen() {
  const colors = useColors();
  return (
    <FlowScreen
      step={1}
      steps={ONBOARDING_STEPS}
      onBack={null}
      primary={{ label: 'Get started', trailingIcon: 'arrow-right', onPress: () => router.push('/onboarding/region'), testID: 'onboarding-start' }}
      secondary={{ label: 'Skip setup', onPress: () => finishOnboarding().catch(() => undefined), testID: 'onboarding-skip' }}>
      <View style={styles.hero}>
        <Glass tone="primary" style={styles.mark}>
          <MaterialCommunityIcons name="map-marker-path" size={36} color={colors.onPrimary} />
        </Glass>
        <Text variant="label" color="accent">
          MileSnap
        </Text>
        <Text variant="display" accessibilityRole="header" testID="flow-heading">
          Every business mile and receipt, logged in seconds.
        </Text>
        <Text variant="bodyLg" color="textMuted">
          A mileage log and receipt scanner for people who work for themselves.
        </Text>
      </View>

      <View style={styles.points}>
        <PointRow icon="map-marker-distance" title="Mileage that prices itself" body="Official IRS, HMRC and CRA rates are built in, or set your own." />
        <PointRow icon="camera-outline" title="Receipts read for you" body="Take a photo and the merchant, date and total are filled in." />
        <PointRow icon="file-chart-outline" title="Reports for tax time" body="Export a PDF or CSV for any month or tax year." />
      </View>
    </FlowScreen>
  );
}

const styles = StyleSheet.create({
  hero: { gap: space.sm, marginTop: space.xs },
  mark: { width: 72, height: 72, alignItems: 'center', justifyContent: 'center', marginBottom: space.xs },
  points: { gap: space.lg, marginTop: space.lg },
});
