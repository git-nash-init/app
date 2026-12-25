import { Inter_300Light, Inter_400Regular, Inter_500Medium, useFonts } from '@expo-google-fonts/inter';
import { ThemeProvider, type ErrorBoundaryProps } from 'expo-router';
import { Stack } from 'expo-router/stack';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { useAppBootstrap } from '@/features/useAppBootstrap';
import { Backdrop, EmptyState, Text, ToastHost, font, space, useColors, useIsDark } from '@/ui';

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
  return (
    <View style={{ flex: 1, justifyContent: 'center', padding: space.xl }}>
      <Backdrop />
      <EmptyState
        icon="alert-circle-outline"
        title={title}
        body="Your saved trips and receipts are safe on this device. Try again, and restart the app if this keeps happening."
        actionLabel="Try again"
        onAction={onRetry}
      />
      <Text variant="small" color="textMuted" align="center" selectable>
        {message}
      </Text>
    </View>
  );
}

export default function RootLayout() {
  const colors = useColors();
  const dark = useIsDark();
  const { boot, retry } = useAppBootstrap();
  // If the fonts fail to load the app still opens, in the system typeface.
  const [fontsLoaded, fontError] = useFonts({ Inter_300Light, Inter_400Regular, Inter_500Medium });
  const fontsReady = fontsLoaded || fontError !== null;
  const waiting = boot.status === 'loading' || !fontsReady;

  useEffect(() => {
    if (!waiting) SplashScreen.hideAsync().catch(() => undefined);
  }, [waiting]);

  const navigationTheme = {
    dark,
    colors: {
      primary: colors.primary,
      background: colors.canvas,
      card: colors.canvas,
      text: colors.text,
      border: colors.hairline,
      notification: colors.primary,
    },
    fonts: {
      regular: { fontFamily: font.regular, fontWeight: '400' as const },
      medium: { fontFamily: font.medium, fontWeight: '500' as const },
      bold: { fontFamily: font.medium, fontWeight: '500' as const },
      heavy: { fontFamily: font.medium, fontWeight: '500' as const },
    },
  };

  return (
    <SafeAreaProvider>
      <StatusBar style={dark ? 'light' : 'dark'} />
      {waiting ? (
        // The native splash screen is still covering this.
        <View style={{ flex: 1, backgroundColor: colors.canvas }} />
      ) : boot.status === 'error' ? (
        <FatalScreen title="MileSnap could not open its data" message={boot.message} onRetry={retry} />
      ) : (
        <ThemeProvider value={navigationTheme}>
          {/* Every page draws its own frosted header, so the navigator's is off. */}
          <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.canvas }, animation: 'slide_from_right' }} />
          <ToastHost />
        </ThemeProvider>
      )}
    </SafeAreaProvider>
  );
}
