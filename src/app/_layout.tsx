// Imported by weight: the package's main entry would bundle every weight and italic.
import { Overpass_400Regular } from '@expo-google-fonts/overpass/400Regular';
import { Overpass_600SemiBold } from '@expo-google-fonts/overpass/600SemiBold';
import { Overpass_800ExtraBold } from '@expo-google-fonts/overpass/800ExtraBold';
import { Overpass_900Black } from '@expo-google-fonts/overpass/900Black';
import { useFonts } from 'expo-font';
import { ThemeProvider, type ErrorBoundaryProps } from 'expo-router';
import { Stack } from 'expo-router/stack';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { ScrollView, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { useAppBootstrap } from '@/features/useAppBootstrap';
import { EmptyState, Text, ToastHost, font, space, useColors, useIsDark } from '@/ui';

SplashScreen.preventAutoHideAsync().catch(() => undefined);

/**
 * Catches render errors anywhere below the root. Expo Router mounts this in place of
 * the failed route, so the app shows a recoverable screen instead of closing.
 */
export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  return (
    <SafeAreaProvider>
      <FatalScreen title="Something went wrong" message={error.message} onRetry={retry} />
    </SafeAreaProvider>
  );
}

function FatalScreen({ title, message, onRetry }: { title: string; message: string; onRetry: () => void }) {
  const colors = useColors();
  return (
    <ScrollView style={{ backgroundColor: colors.canvas }} contentContainerStyle={{ flexGrow: 1, justifyContent: 'center' }}>
      <EmptyState
        scene="wrong"
        title={title}
        body="Your saved trips and receipts are safe on this phone. Try again, and restart the app if this keeps happening."
        actionLabel="Try again"
        onAction={onRetry}
      />
      <Text variant="small" color="textMuted" selectable style={{ paddingHorizontal: space.md }}>
        {message}
      </Text>
    </ScrollView>
  );
}

// These forms ask before discarding, so the iOS edge swipe must not close them silently.
const FORM = { animation: 'slide_from_bottom', gestureEnabled: false } as const;

export default function RootLayout() {
  const colors = useColors();
  const dark = useIsDark();
  const { boot, retry } = useAppBootstrap();
  // If the fonts fail to load the app still opens, in the system typeface.
  const [fontsLoaded, fontError] = useFonts({ Overpass_400Regular, Overpass_600SemiBold, Overpass_800ExtraBold, Overpass_900Black });
  const fontsReady = fontsLoaded || fontError !== null;
  const waiting = boot.status === 'loading' || !fontsReady;

  useEffect(() => {
    if (!waiting) SplashScreen.hideAsync().catch(() => undefined);
  }, [waiting]);

  const navigationTheme = {
    dark,
    colors: {
      primary: colors.text,
      background: colors.canvas,
      card: colors.canvas,
      text: colors.text,
      border: colors.hairline,
      notification: colors.primary,
    },
    fonts: {
      regular: { fontFamily: font.regular, fontWeight: '400' as const },
      medium: { fontFamily: font.medium, fontWeight: '600' as const },
      bold: { fontFamily: font.bold, fontWeight: '800' as const },
      heavy: { fontFamily: font.heavy, fontWeight: '900' as const },
    },
  };

  return (
    <SafeAreaProvider>
      <StatusBar style={dark ? 'light' : 'dark'} />
      {waiting ? (
        // The native splash screen is still covering this.
        <View style={{ flex: 1, backgroundColor: colors.primary }} />
      ) : boot.status === 'error' ? (
        <FatalScreen title="MileSnap could not open its data" message={boot.message} onRetry={retry} />
      ) : (
        <ThemeProvider value={navigationTheme}>
          <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.canvas }, animation: 'slide_from_right' }}>
            <Stack.Screen name="trip/new" options={FORM} />
            <Stack.Screen name="receipt/new" options={FORM} />
            {['trip/[id]', 'receipt/[id]', 'income/[id]', 'clients/[id]', 'vehicles/[id]', 'loans/[id]', 'loans/form'].map((name) => (
              <Stack.Screen key={name} name={name} options={{ gestureEnabled: false }} />
            ))}
          </Stack>
          <ToastHost />
        </ThemeProvider>
      )}
    </SafeAreaProvider>
  );
}
