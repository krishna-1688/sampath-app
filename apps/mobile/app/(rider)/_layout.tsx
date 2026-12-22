import { useEffect } from 'react';
import { Stack } from 'expo-router';
import { riderSharer } from '../../src/riderSharing';

export default function RiderLayout() {
  // Signing out leaves the rider's screens: nothing is shared after that.
  useEffect(() => () => void riderSharer.stop(), []);
  return <Stack screenOptions={{ headerShown: false }} />;
}
