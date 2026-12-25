import { MaterialCommunityIcons } from '@expo/vector-icons';
import { BlurTargetView } from 'expo-blur';
import { Redirect, router, usePathname, type Href } from 'expo-router';
import { Tabs } from 'expo-router/js-tabs';
import { useEffect, useRef, useState } from 'react';
import { Keyboard, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useOnboardingStore } from '@/store/onboardingStore';
import { BlurTargetContext, Glass, type IconName, type ViewRef, MAX_WIDTH, ScalePressable, Text, TAB_BAR, space, useColors } from '@/ui';

interface TabItem {
  href: Href;
  path: string;
  label: string;
  icon: IconName;
  activeIcon: IconName;
}

const TABS: readonly TabItem[] = [
  { href: '/', path: '/', label: 'Dashboard', icon: 'view-dashboard-outline', activeIcon: 'view-dashboard' },
  { href: '/mileage', path: '/mileage', label: 'Log Mileage', icon: 'map-marker-distance', activeIcon: 'map-marker-distance' },
  { href: '/receipts', path: '/receipts', label: 'Receipts', icon: 'receipt-text-outline', activeIcon: 'receipt-text' },
  { href: '/settings', path: '/settings', label: 'Settings', icon: 'cog-outline', activeIcon: 'cog' },
];

function useKeyboardVisible(): boolean {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', () => setVisible(true));
    const hide = Keyboard.addListener('keyboardDidHide', () => setVisible(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  return visible;
}

/**
 * Floating night-glass tab bar. It is drawn beside the pages, not inside them, so it
 * can blur whatever scrolls underneath. It stays in the night colour in both themes.
 */
function FloatingTabBar() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const pathname = usePathname();
  const keyboardVisible = useKeyboardVisible();
  if (keyboardVisible) return null;

  return (
    <View pointerEvents="box-none" style={[styles.dock, { bottom: insets.bottom + TAB_BAR.gap }]}>
      <Glass tone="bar" blur radius={TAB_BAR.height / 2} style={styles.bar} accessibilityRole="tablist">
        {TABS.map((tab) => {
          const active = pathname === tab.path;
          return (
            <ScalePressable
              key={tab.path}
              onPress={() => router.navigate(tab.href)}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              accessibilityLabel={tab.label}
              pressedScale={0.94}
              testID={`tab-${tab.path === '/' ? 'dashboard' : tab.path.slice(1)}`}
              containerStyle={styles.slot}
              style={styles.item}>
              <View style={[styles.pill, active ? { backgroundColor: colors.barActive } : null]}>
                <MaterialCommunityIcons name={active ? tab.activeIcon : tab.icon} size={22} color={active ? colors.onBar : colors.onBarMuted} />
              </View>
              <Text variant="legal" numberOfLines={1} style={{ color: active ? colors.onBar : colors.onBarMuted }}>
                {tab.label}
              </Text>
            </ScalePressable>
          );
        })}
      </Glass>
    </View>
  );
}

export default function TabsLayout() {
  const onboarded = useOnboardingStore((state) => state.done);
  const target = useRef<ViewRef>(null);

  if (!onboarded) return <Redirect href="/onboarding" />;

  return (
    <View style={styles.root}>
      <BlurTargetView ref={target} style={styles.root}>
        <Tabs tabBar={() => null} screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: 'transparent' } }}>
          <Tabs.Screen name="index" options={{ title: 'Dashboard' }} />
          <Tabs.Screen name="mileage" options={{ title: 'Log Mileage' }} />
          <Tabs.Screen name="receipts" options={{ title: 'Receipts' }} />
          <Tabs.Screen name="settings" options={{ title: 'Settings' }} />
        </Tabs>
      </BlurTargetView>
      <BlurTargetContext.Provider value={target}>
        <FloatingTabBar />
      </BlurTargetContext.Provider>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  dock: { position: 'absolute', left: space.md, right: space.md, alignItems: 'center' },
  bar: {
    width: '100%',
    maxWidth: MAX_WIDTH,
    height: TAB_BAR.height,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: space.xxs,
  },
  slot: { flex: 1 },
  item: { alignItems: 'center', justifyContent: 'center', gap: 2, height: TAB_BAR.height },
  pill: { width: 52, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
});
