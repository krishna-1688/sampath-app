import { useEffect } from 'react';
import { Stack } from 'expo-router';
import { loadLang } from '../src/i18n';
import * as SplashScreen from 'expo-splash-screen';
import { useFonts } from 'expo-font';
import { Catamaran_800ExtraBold } from '@expo-google-fonts/catamaran';
import { HindMadurai_400Regular, HindMadurai_600SemiBold } from '@expo-google-fonts/hind-madurai';

void SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [loaded, error] = useFonts({ Catamaran_800ExtraBold, HindMadurai_400Regular, HindMadurai_600SemiBold });

  useEffect(() => {
    void loadLang();
  }, []);

  useEffect(() => {
    // Hide the splash once fonts are ready; on a font error still show the app with system fonts.
    if (loaded || error) void SplashScreen.hideAsync();
  }, [loaded, error]);

  if (!loaded && !error) return null;
  return <Stack screenOptions={{ headerShown: false }} />;
}
