import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { finishSetup } from '@/features/setup';
import { Button, MAX_WIDTH, SceneArt, Text, space, useColors } from '@/ui';

export default function WelcomeScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.root, { backgroundColor: colors.primary }]}>
      <View style={styles.art}>
        <SceneArt scene="road" style={styles.fill} />
      </View>
      <View style={[styles.copy, { paddingBottom: insets.bottom + space.md }]}>
        <Animated.View entering={FadeInDown.duration(500)} style={styles.words}>
          <Text variant="display" color="onPrimary" accessibilityRole="header" testID="flow-heading">
            Every mile{'\n'}is money.
          </Text>
          <Text variant="bodyLg" color="onPrimary">
            MileSnap logs your business miles and receipts, and works out what they save you in tax.
          </Text>
        </Animated.View>
        <Button label="Set up in two steps" variant="dark" trailingIcon="arrow-right" onPress={() => router.push('/onboarding/rate')} testID="onboarding-start" />
        <Button label="Skip, use my phone's region" variant="text" onPress={() => finishSetup().catch(() => undefined)} testID="onboarding-skip" color={colors.onPrimary} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  art: { flex: 1, minHeight: 200, overflow: 'hidden' },
  // Fills whatever height is left, cropping the scene rather than letterboxing it.
  fill: { aspectRatio: undefined, height: '100%' },
  copy: { width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center', paddingHorizontal: space.lg, paddingTop: space.xl, gap: space.xs },
  words: { gap: space.sm, marginBottom: space.md },
});
