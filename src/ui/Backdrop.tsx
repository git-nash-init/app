import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, View } from 'react-native';

import { useColors } from './theme';

const CLEAR = 'rgba(255, 255, 255, 0)';

/**
 * The canvas behind every screen: the flat night or day colour with soft pools of
 * indigo light in opposite corners. Glass surfaces pick up this light.
 */
export function Backdrop() {
  const colors = useColors();
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: colors.canvas }]}>
      <LinearGradient colors={[colors.glowA, CLEAR]} start={{ x: 1, y: 0 }} end={{ x: 0.25, y: 0.55 }} style={StyleSheet.absoluteFill} />
      <LinearGradient colors={[colors.glowB, CLEAR]} start={{ x: 0, y: 0.15 }} end={{ x: 0.7, y: 0.6 }} style={StyleSheet.absoluteFill} />
      <LinearGradient colors={[CLEAR, colors.glowC]} start={{ x: 0.6, y: 0.5 }} end={{ x: 0, y: 1 }} style={StyleSheet.absoluteFill} />
    </View>
  );
}
