import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import type { RpcPort } from '@sampath/api';
import type { PermissionState, PushDeps } from './push';

const KEY = 'sampath.pushToken';
const state = (s: string): PermissionState => (s === 'granted' ? 'granted' : s === 'denied' ? 'denied' : 'undetermined');

/** The real phone: expo-notifications for permission and token, our own RPCs for the server. */
export function makePushDeps(port: RpcPort): PushDeps {
  return {
    permission: async () => state((await Notifications.getPermissionsAsync()).status),
    request: async () => state((await Notifications.requestPermissionsAsync()).status),
    getToken: async () => {
      // An Expo project id (EAS) is needed to get a token; without one this phone simply gets no push (OQ-43).
      const projectId = (Constants.expoConfig?.extra as { eas?: { projectId?: string } } | undefined)?.eas?.projectId;
      if (!projectId) return null;
      if (Platform.OS === 'android') await Notifications.setNotificationChannelAsync('default', { name: 'default', importance: Notifications.AndroidImportance.HIGH });
      return (await Notifications.getExpoPushTokenAsync({ projectId })).data;
    },
    register: async (token) => { await port.rpc('register_device', { p_token: token, p_platform: Platform.OS }); },
    unregister: async (token) => { await port.rpc('unregister_device', { p_token: token }); },
    load: () => AsyncStorage.getItem(KEY),
    save: async (t) => { if (t) await AsyncStorage.setItem(KEY, t); else await AsyncStorage.removeItem(KEY); },
  };
}
