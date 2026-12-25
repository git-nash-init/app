import { useState, type ReactNode } from 'react';
import {
  Animated,
  Pressable as RNPressable,
  type PressableProps as RNPressableProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

export interface ScalePressableProps extends Omit<RNPressableProps, 'style'> {
  style?: StyleProp<ViewStyle>;
  /** Layout of the control within its parent (flex, width). `style` is for what is inside it. */
  containerStyle?: StyleProp<ViewStyle>;
  /** How far the control shrinks while pressed. 1 disables the effect. */
  pressedScale?: number;
}

/** Pressable with a quick spring "give" on touch: the app's standard press feedback. */
export function ScalePressable({ style, containerStyle, pressedScale = 0.97, onPressIn, onPressOut, disabled, ...rest }: ScalePressableProps) {
  // Held in state (not a ref) so it can be read while rendering.
  const [scale] = useState(() => new Animated.Value(1));

  const animate = (toValue: number) =>
    Animated.spring(scale, { toValue, useNativeDriver: true, speed: 40, bounciness: 4 }).start();

  return (
    <RNPressable
      style={containerStyle}
      disabled={disabled}
      onPressIn={(event) => {
        animate(pressedScale);
        onPressIn?.(event);
      }}
      onPressOut={(event) => {
        animate(1);
        onPressOut?.(event);
      }}
      {...rest}>
      <Animated.View style={[style, { transform: [{ scale }] }, disabled ? { opacity: 0.45 } : null]}>
        {rest.children as ReactNode}
      </Animated.View>
    </RNPressable>
  );
}
