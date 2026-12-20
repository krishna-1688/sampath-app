import AsyncStorage from '@react-native-async-storage/async-storage';
import type { riderApi } from '@sampath/api';
import type { RiderRun } from '@sampath/shared';
import type { RunCache } from './features/rider/useRiderRun';

export type RiderService = ReturnType<typeof riderApi>;
let service: RiderService | null = null;
/** Wired to Supabase in wireServices; tests inject a fake. */
export const setRiderService = (s: RiderService | null) => void (service = s);
export const getRiderService = (): RiderService | null => service;

const KEY = 'sampath.rider.run';
/** Last good run, kept on the phone so the rider can still see the stops when the network drops. */
export const runCache: RunCache = {
  async get() {
    const raw = await AsyncStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as RiderRun) : null;
  },
  async set(r) {
    await AsyncStorage.setItem(KEY, JSON.stringify(r));
  },
};
