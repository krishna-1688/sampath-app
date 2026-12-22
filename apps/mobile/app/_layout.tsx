import { useEffect, useState } from 'react';
import { Stack, router } from 'expo-router';
import { useReducedMotion } from '../src/ui/press';
import { isLangChosen, loadLang } from '../src/i18n';
import { landingRoute } from '../src/auth/guard';
import { useSession } from '../src/auth/session';
import { supabase } from '../src/supabase';
import { wireServices } from '../src/wireServices';
import '../src/riderSharing'; // Android wakes the location task by name, so it must be defined at the start (D-037)
import { initTelemetry } from '../src/lib/telemetry';
import { nativeTelemetryConfig } from '../src/lib/telemetryNative';
import * as SplashScreen from 'expo-splash-screen';
import { useFonts } from 'expo-font';
import { Catamaran_800ExtraBold } from '@expo-google-fonts/catamaran';
import { HindMadurai_400Regular, HindMadurai_600SemiBold } from '@expo-google-fonts/hind-madurai';

void SplashScreen.preventAutoHideAsync();
// Connect the screens to the live project (URL and publishable key from .env.local) before anything renders: a screen's
// own effects run before this layout's effects, so wiring in an effect left Home without a service on a cold start.
// Without the keys the app browses nothing and says so.
if (supabase) void wireServices(supabase as never);

export default function RootLayout() {
  const reduced = useReducedMotion();
  const [loaded, error] = useFonts({ Catamaran_800ExtraBold, HindMadurai_400Regular, HindMadurai_600SemiBold });

  const session = useSession();
  const [langReady, setLangReady] = useState(false);

  useEffect(() => {
    void loadLang().then(() => setLangReady(true));
    void initTelemetry(nativeTelemetryConfig()).catch(() => undefined);   // M14.2: no-op until the Sentry DSN / PostHog key are set
  }, []);

  // One guard decides where the user belongs (M3.5); '/' (browsing) is left alone.
  // It moves the user only when the answer changes: the session is a new object after every token refresh, and moving
  // then would take a rider off the payment screen.
  const to = langReady ? landingRoute({ langChosen: isLangChosen(), session }) : null;
  useEffect(() => {
    if (to && to !== '/') router.replace(to as never);
  }, [to]);

  useEffect(() => {
    // Hide the splash once fonts are ready; on a font error still show the app with system fonts.
    if (loaded || error) void SplashScreen.hideAsync();
  }, [loaded, error]);

  if (!loaded && !error) return null;
  // Smoothness pass: native slide between screens; the cart and list camera rise from the bottom like sheets.
  // Phones set to reduce motion get no animation.
  const slide = reduced ? 'none' : 'slide_from_right';
  const rise = reduced ? 'none' : 'slide_from_bottom';
  return (
    <Stack screenOptions={{ headerShown: false, animation: slide, gestureEnabled: true }}>
      <Stack.Screen name="cart" options={{ animation: rise }} />
      <Stack.Screen name="list-photo" options={{ animation: rise }} />
    </Stack>
  );
}
