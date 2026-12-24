import { ThemeProvider, type ErrorBoundaryProps } from 'expo-router';
import { Stack } from 'expo-router/stack';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { Platform, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { useAppBootstrap } from '@/features/useAppBootstrap';
import { EmptyState, Text, ToastHost, space, useColors, useIsDark } from '@/ui';

SplashScreen.preventAutoHideAsync().catch(() => undefined);

// Android's system font (Roboto) by its family aliases; the browser preview uses the system UI font.
const SANS = Platform.select({ android: 'sans-serif', default: 'system-ui' });
const SANS_MEDIUM = Platform.select({ android: 'sans-serif-medium', default: 'system-ui' });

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
    <View style={{ flex: 1, justifyContent: 'center', backgroundColor: colors.background, padding: space.xl }}>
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

  const navigationTheme = {
    dark,
    colors: {
      primary: colors.primary,
      background: colors.background,
      card: colors.surface,
      text: colors.text,
      border: colors.outline,
      notification: colors.danger,
    },
    fonts: {
      regular: { fontFamily: SANS, fontWeight: '400' as const },
      medium: { fontFamily: SANS_MEDIUM, fontWeight: '500' as const },
      bold: { fontFamily: SANS, fontWeight: '700' as const },
      heavy: { fontFamily: SANS, fontWeight: '800' as const },
    },
  };

  return (
    <SafeAreaProvider>
      <StatusBar style={dark ? 'light' : 'dark'} />
      {boot.status === 'loading' ? (
        // The native splash screen is still covering this.
        <View style={{ flex: 1, backgroundColor: colors.background }} />
      ) : boot.status === 'error' ? (
        <FatalScreen title="MileSnap could not open its data" message={boot.message} onRetry={retry} />
      ) : (
        <ThemeProvider value={navigationTheme}>
          <Stack
            screenOptions={{
              headerStyle: { backgroundColor: colors.background },
              headerShadowVisible: false,
              headerTintColor: colors.text,
              headerTitleStyle: { fontWeight: '600' },
              contentStyle: { backgroundColor: colors.background },
              animation: 'slide_from_right',
            }}>
            <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
            <Stack.Screen name="trip/[id]" options={{ title: 'Edit trip' }} />
            <Stack.Screen name="receipt/[id]" options={{ title: 'Receipt' }} />
            <Stack.Screen name="history" options={{ title: 'History' }} />
            <Stack.Screen name="export" options={{ title: 'Export report' }} />
          </Stack>
          <ToastHost />
        </ThemeProvider>
      )}
    </SafeAreaProvider>
  );
}
