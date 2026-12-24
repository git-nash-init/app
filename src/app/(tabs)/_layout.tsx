import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Tabs } from 'expo-router/js-tabs';
import type { ColorValue } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { type IconName, useColors } from '@/ui';

function icon(name: IconName, focusedName: IconName) {
  return function TabIcon({ color, focused }: { color: ColorValue; focused: boolean }) {
    return <MaterialCommunityIcons name={focused ? focusedName : name} size={24} color={typeof color === 'string' ? color : undefined} />;
  };
}

export default function TabsLayout() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textMuted,
        // Taller than the 49dp default so icon and label sit in a comfortable 48dp+ touch target.
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopColor: colors.outline,
          height: 64 + insets.bottom,
          paddingTop: 6,
        },
        tabBarLabelStyle: { fontSize: 12, lineHeight: 16, fontWeight: '600' },
        tabBarLabelPosition: 'below-icon',
        tabBarHideOnKeyboard: true,
      }}>
      <Tabs.Screen
        name="index"
        options={{ title: 'Dashboard', tabBarIcon: icon('view-dashboard-outline', 'view-dashboard') }}
      />
      <Tabs.Screen
        name="mileage"
        options={{ title: 'Log Mileage', tabBarIcon: icon('map-marker-distance', 'map-marker-distance') }}
      />
      <Tabs.Screen name="receipts" options={{ title: 'Receipts', tabBarIcon: icon('receipt-text-outline', 'receipt-text') }} />
      <Tabs.Screen name="settings" options={{ title: 'Settings', tabBarIcon: icon('cog-outline', 'cog') }} />
    </Tabs>
  );
}
