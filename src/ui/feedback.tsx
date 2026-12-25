import { useEffect, useState } from 'react';
import { Alert, Animated, Platform, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { create } from 'zustand';

import { Text } from './Text';
import { radius, space, useColors } from './theme';

interface ToastState {
  message: string | null;
  key: number;
  show: (message: string) => void;
  clear: () => void;
}

const useToastStore = create<ToastState>((set) => ({
  message: null,
  key: 0,
  show: (message) => set((state) => ({ message, key: state.key + 1 })),
  clear: () => set({ message: null }),
}));

/** Brief confirmation at the bottom of the screen ("Trip saved"). Callable from anywhere. */
export function toast(message: string): void {
  useToastStore.getState().show(message);
}

export function ToastHost() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { message, key, clear } = useToastStore();
  const [progress] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (!message) return;
    progress.setValue(0);
    const animation = Animated.sequence([
      Animated.timing(progress, { toValue: 1, duration: 180, useNativeDriver: true }),
      Animated.delay(2400),
      Animated.timing(progress, { toValue: 0, duration: 220, useNativeDriver: true }),
    ]);
    animation.start(({ finished }) => {
      if (finished) clear();
    });
    return () => animation.stop();
  }, [message, key, progress, clear]);

  if (!message) return null;
  return (
    <Animated.View
      pointerEvents="none"
      accessibilityLiveRegion="polite"
      style={[
        styles.toast,
        {
          backgroundColor: colors.barSolid,
          borderColor: colors.barEdge,
          bottom: insets.bottom + 112,
          opacity: progress,
          transform: [{ translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [12, 0] }) }],
        },
      ]}>
      <Text variant="smallStrong" color="onBar" align="center">
        {message}
      </Text>
    </Animated.View>
  );
}

export interface ConfirmOptions {
  title: string;
  message: string;
  confirmLabel: string;
  destructive?: boolean;
}

/** Native confirmation dialog. Resolves true only when the confirm button is pressed. */
export function confirm({ title, message, confirmLabel, destructive }: ConfirmOptions): Promise<boolean> {
  if (Platform.OS === 'web') {
    // Alert.alert is a no-op on web; the browser dialog keeps the dev preview usable.
    return Promise.resolve(globalThis.confirm?.(`${title}\n\n${message}`) ?? false);
  }
  return new Promise((resolve) => {
    Alert.alert(
      title,
      message,
      [
        { text: 'Cancel', style: 'cancel', onPress: () => resolve(false) },
        { text: confirmLabel, style: destructive ? 'destructive' : 'default', onPress: () => resolve(true) },
      ],
      { cancelable: true, onDismiss: () => resolve(false) }
    );
  });
}

export function notify(title: string, message: string): void {
  if (Platform.OS === 'web') {
    globalThis.alert?.(`${title}\n\n${message}`);
    return;
  }
  Alert.alert(title, message);
}

const styles = StyleSheet.create({
  toast: {
    position: 'absolute',
    alignSelf: 'center',
    maxWidth: 360,
    marginHorizontal: space.md,
    paddingHorizontal: space.lg,
    paddingVertical: space.sm,
    borderRadius: radius.xl,
    borderWidth: 1,
  },
});
