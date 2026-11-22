import '@/i18n';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ToastProvider } from '@/components';
import { DataProvider } from '@/data/DataProvider';
import { useSession } from '@/features/auth';
import { useVerification } from '@/features/auth/useVerification';
import { useMe } from '@/features/profile/useMe';
import { restoreAppLanguage } from '@/i18n';
import { usePrefs } from '@/lib/prefs';
import { fontAssets, useTheme } from '@/theme';

SplashScreen.preventAutoHideAsync().catch(() => undefined);

export const unstable_settings = { anchor: 'index' };

export default function RootLayout() {
  const [fontsLoaded, fontsError] = useFonts(fontAssets);
  // Fonts that fail to load fall back to system fonts rather than blocking the app.
  const fontsReady = fontsLoaded || Boolean(fontsError);

  return (
    <SafeAreaProvider>
      {/* The local database opens behind the native splash; children render once it is ready. */}
      <DataProvider>
        {fontsReady && (
          <ToastProvider>
            <RootNavigator />
          </ToastProvider>
        )}
      </DataProvider>
    </SafeAreaProvider>
  );
}

/**
 * Route guards. Signed out → (auth). Signed in but not an approved-and-welcomed student → verify.
 * Verified → the app. When a guard flips (log in, approval, log out), Expo Router goes back to the
 * anchor (`index`), which redirects to the right screen.
 */
function RootNavigator() {
  const { colors, scheme } = useTheme();
  const status = useSession((s) => s.status);
  const signOut = useSession((s) => s.signOut);
  const prefsReady = usePrefs((s) => s.hydrated);
  const me = useMe();
  const verification = useVerification();

  useEffect(() => {
    void Promise.all([useSession.getState().hydrate(), restoreAppLanguage(), usePrefs.getState().hydrate()]);
  }, []);

  // A stored session for a student that no longer exists is treated as signed out.
  useEffect(() => {
    if (status === 'signedIn' && me === null) void signOut();
  }, [status, me, signOut]);

  const ready =
    prefsReady &&
    status !== 'loading' &&
    !(status === 'signedIn' && (me === undefined || verification === undefined));
  // Wait for the first load only. After that the navigator stays mounted: a short reload after
  // log in keeps the current screen until the guards below flip.
  const booted = useRef(false);
  if (ready) booted.current = true;
  useEffect(() => {
    if (ready) SplashScreen.hideAsync().catch(() => undefined);
  }, [ready]);

  if (!booted.current) return null;

  const signedIn = status === 'signedIn' && Boolean(me) && Boolean(verification);
  const inApp = signedIn && verification?.status === 'approved' && verification.acknowledged;

  return (
    <>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.background },
          animation: 'slide_from_right',
        }}
      >
        <Stack.Screen name="index" />
        <Stack.Protected guard={!signedIn}>
          <Stack.Screen name="(auth)" />
        </Stack.Protected>
        <Stack.Protected guard={signedIn && !inApp}>
          <Stack.Screen name="verify" />
        </Stack.Protected>
        <Stack.Protected guard={inApp}>
          <Stack.Screen name="(app)" />
        </Stack.Protected>
        <Stack.Screen name="demo-admin" options={{ animation: 'slide_from_bottom' }} />
        <Stack.Screen name="legal/[doc]" options={{ presentation: 'modal' }} />
        <Stack.Screen name="dev/components" />
      </Stack>
    </>
  );
}
