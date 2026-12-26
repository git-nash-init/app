import { useEffect } from 'react';
import { Alert, Platform, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { create } from 'zustand';

import { haptic } from './haptics';
import { Sign, signInk, type SignTone } from './Sign';
import { Text } from './Text';
import { space, useColors } from './theme';

interface ToastState {
  message: string | null;
  tone: SignTone;
  key: number;
  show: (message: string, tone: SignTone) => void;
  clear: () => void;
}

const useToastStore = create<ToastState>((set) => ({
  message: null,
  tone: 'warning',
  key: 0,
  show: (message, tone) => set((state) => ({ message, tone, key: state.key + 1 })),
  clear: () => set({ message: null }),
}));

/** Brief notice on a yellow sign. Callable from anywhere. */
export function toast(message: string): void {
  useToastStore.getState().show(message, 'warning');
}

/** Something was saved: a green guide sign drops in from above. */
export function celebrate(message: string): void {
  haptic('success');
  useToastStore.getState().show(message, 'guide');
}

const VISIBLE_MS = 2600;

/** The overhead sign: it drops in on its gantry, swings once, and lifts away. */
export function ToastHost() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { message, tone, key, clear } = useToastStore();
  const drop = useSharedValue(0);
  const swing = useSharedValue(0);

  useEffect(() => {
    if (!message) return;
    drop.set(0);
    drop.set(withSequence(withSpring(1, { stiffness: 210, damping: 17, mass: 0.9 }), withDelay(VISIBLE_MS - 700, withTiming(0, { duration: 220 }))));
    swing.set(withSequence(withTiming(-2.2, { duration: 150 }), withSpring(0, { stiffness: 90, damping: 5, mass: 0.8 })));
    const timer = setTimeout(clear, VISIBLE_MS + 300);
    return () => clearTimeout(timer);
  }, [message, key, clear, drop, swing]);

  const style = useAnimatedStyle(() => ({
    transform: [{ translateY: (drop.get() - 1) * 190 }, { rotate: `${swing.get()}deg` }],
  }));

  if (!message) return null;
  return (
    <Animated.View
      pointerEvents="none"
      accessibilityLiveRegion="polite"
      testID="toast"
      style={[styles.host, { top: 0, transformOrigin: 'top center' }, style]}>
      <View style={[styles.posts, { height: insets.top + space.md }]}>
        <View style={styles.post} />
        <View style={styles.post} />
      </View>
      {/* A saved entry gets a full-width sign, so it replaces whatever sign is on the page rather than half covering it. */}
      <View style={tone === 'guide' ? styles.wide : null}>
        <Sign tone={tone} style={[styles.sign, tone === 'guide' && styles.tall]}>
          <Text variant={tone === 'guide' ? 'title' : 'bodyStrong'} align="center" style={{ color: signInk(tone, colors) }}>
            {message}
          </Text>
        </Sign>
      </View>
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
  if (destructive) haptic('warning');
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
  host: { position: 'absolute', alignSelf: 'center', left: 0, right: 0, paddingHorizontal: space.md, alignItems: 'center' },
  posts: { flexDirection: 'row', width: 150, justifyContent: 'space-between' },
  post: { width: 6, height: '100%', backgroundColor: '#8C8C86' },
  sign: { paddingVertical: space.sm, paddingHorizontal: space.lg },
  wide: { width: '100%', maxWidth: 480 - space.md * 2 },
  tall: { minHeight: 114, justifyContent: 'center' },
});
