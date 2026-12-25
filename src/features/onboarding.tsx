import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { useOnboardingStore } from '@/store/onboardingStore';
import { Button, Glass, type IconName, Text, space, useColors } from '@/ui';

export const ONBOARDING_STEPS = 6;

/**
 * Marks setup as seen and leaves it. Works for the first run (setup is the only page)
 * and for a replay from Settings (setup sits on top of the tabs).
 */
export async function finishOnboarding(then?: () => void): Promise<void> {
  await useOnboardingStore.getState().complete();
  if (router.canDismiss()) router.dismissAll();
  router.replace('/');
  then?.();
}

/** "Skip" in the header of every setup page: keeps the values detected from the phone. */
export function SkipButton() {
  return <Button label="Skip" variant="text" compact block={false} onPress={() => finishOnboarding().catch(() => undefined)} testID="onboarding-skip" />;
}

/** Icon, title and one supporting line; used for the feature and privacy lists. */
export function PointRow({ icon, title, body }: { icon: IconName; title: string; body: string }) {
  const colors = useColors();
  return (
    <View style={styles.point}>
      <Glass tone="selected" style={styles.pointIcon}>
        <MaterialCommunityIcons name={icon} size={22} color={colors.accent} />
      </Glass>
      <View style={styles.pointText}>
        <Text variant="bodyStrong">{title}</Text>
        <Text variant="small" color="textMuted">
          {body}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  point: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  pointIcon: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  pointText: { flex: 1, gap: 2 },
});
