import type { ReactNode } from 'react';
import { Pressable as RNPressable, type PressableProps as RNPressableProps, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

import { haptic, type Haptic } from './haptics';

export interface ScalePressableProps extends Omit<RNPressableProps, 'style'> {
  style?: StyleProp<ViewStyle>;
  /** Layout of the control within its parent (flex, width). `style` is for what is inside it. */
  containerStyle?: StyleProp<ViewStyle>;
  /** How far the control shrinks while pressed. 1 disables the effect. */
  pressedScale?: number;
  /** Light tick on press. Pass null for controls that are pressed repeatedly. */
  feedback?: Haptic | null;
}

const SPRING = { stiffness: 520, damping: 26, mass: 0.6 };

/** Pressable with a quick spring "give" on touch: the app's standard press feedback. */
export function ScalePressable({
  style,
  containerStyle,
  pressedScale = 0.97,
  feedback = 'tap',
  onPress,
  onPressIn,
  onPressOut,
  disabled,
  ...rest
}: ScalePressableProps) {
  const scale = useSharedValue(1);
  const animated = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));

  return (
    <RNPressable
      style={containerStyle}
      disabled={disabled}
      onPress={(event) => {
        if (feedback) haptic(feedback);
        onPress?.(event);
      }}
      onPressIn={(event) => {
        scale.set(withSpring(pressedScale, SPRING));
        onPressIn?.(event);
      }}
      onPressOut={(event) => {
        scale.set(withSpring(1, SPRING));
        onPressOut?.(event);
      }}
      {...rest}>
      <Animated.View style={[style, animated, disabled ? { opacity: 0.4 } : null]}>{rest.children as ReactNode}</Animated.View>
    </RNPressable>
  );
}
