import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Redirect, router, usePathname, type Href } from 'expo-router';
import { Tabs } from 'expo-router/js-tabs';
import { useEffect, useState } from 'react';
import { Keyboard, Platform, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTripTracker } from '@/services/tripTracker';
import { useOnboardingStore } from '@/store/onboardingStore';
import { type IconName, MAX_WIDTH, ScalePressable, TAB_BAR_HEIGHT, Text, useColors } from '@/ui';

interface TabItem {
  href: Href;
  path: string;
  label: string;
  icon: IconName;
}

const TABS: readonly TabItem[] = [
  { href: '/', path: '/', label: 'Dashboard', icon: 'speedometer' },
  { href: '/mileage', path: '/mileage', label: 'Log Mileage', icon: 'road-variant' },
  { href: '/receipts', path: '/receipts', label: 'Receipts', icon: 'receipt-text' },
  { href: '/settings', path: '/settings', label: 'Settings', icon: 'cog' },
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

/** Asphalt bar with the current page painted yellow. Solid, so nothing is redrawn while lists scroll. */
function TabBar() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const pathname = usePathname();
  const tracking = useTripTracker((state) => state.tracking);
  const keyboardVisible = useKeyboardVisible();
  if (keyboardVisible && Platform.OS === 'android') return null;

  return (
    <View style={{ backgroundColor: colors.bar, paddingBottom: insets.bottom }}>
      <View accessibilityRole="tablist" style={styles.bar}>
        {TABS.map((tab) => {
          const active = pathname === tab.path;
          const fg = active ? colors.onPrimary : colors.onBarMuted;
          return (
            <ScalePressable
              key={tab.path}
              onPress={() => router.navigate(tab.href)}
              feedback="select"
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              accessibilityLabel={tab.label}
              pressedScale={0.94}
              testID={`tab-${tab.path === '/' ? 'dashboard' : tab.path.slice(1)}`}
              containerStyle={styles.slot}
              style={[styles.item, active ? { backgroundColor: colors.primary } : null]}>
              <MaterialCommunityIcons name={tab.icon} size={24} color={fg} />
              <Text variant="legal" numberOfLines={1} style={{ color: fg }}>
                {tab.label}
              </Text>
              {tab.path === '/mileage' && tracking ? <View style={[styles.live, { borderColor: colors.bar }]} /> : null}
            </ScalePressable>
          );
        })}
      </View>
    </View>
  );
}

export default function TabsLayout() {
  const onboarded = useOnboardingStore((state) => state.done);
  if (!onboarded) return <Redirect href="/onboarding" />;

  return (
    <Tabs tabBar={() => <TabBar />} screenOptions={{ headerShown: false }}>
      <Tabs.Screen name="index" options={{ title: 'Dashboard' }} />
      <Tabs.Screen name="mileage" options={{ title: 'Log Mileage' }} />
      <Tabs.Screen name="receipts" options={{ title: 'Receipts' }} />
      <Tabs.Screen name="settings" options={{ title: 'Settings' }} />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  bar: { width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center', height: TAB_BAR_HEIGHT, flexDirection: 'row' },
  slot: { flex: 1 },
  item: { height: TAB_BAR_HEIGHT, alignItems: 'center', justifyContent: 'center', gap: 2 },
  live: { position: 'absolute', top: 8, left: '60%', width: 12, height: 12, borderRadius: 6, borderWidth: 2, backgroundColor: '#F5A623' },
});
