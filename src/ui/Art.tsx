import { memo } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { SvgXml } from 'react-native-svg';

import { city, empty, home, receipts, road, trips, wrong } from '@/art/generated';

const SCENES = { road, trips, receipts, city, home, empty, wrong };

export type Scene = keyof typeof SCENES;

export interface SceneArtProps {
  scene: Scene;
  /** Width divided by height of the visible window. The scene is centred and cropped to it. */
  ratio?: number;
  style?: StyleProp<ViewStyle>;
}

/** One of the road illustrations, cropped like a photo. Decorative, so hidden from screen readers. */
export const SceneArt = memo(function SceneArt({ scene, ratio = 4 / 3, style }: SceneArtProps) {
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      pointerEvents="none"
      style={[styles.clip, { aspectRatio: ratio }, style]}>
      <SvgXml xml={SCENES[scene]} width="100%" height="100%" preserveAspectRatio="xMidYMid slice" />
    </View>
  );
});

const styles = StyleSheet.create({
  clip: { width: '100%', overflow: 'hidden' },
});
