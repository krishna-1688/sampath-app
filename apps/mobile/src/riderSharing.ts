import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';
import { t } from '@sampath/shared';
import { getLang } from './i18n';
import { getRiderService } from './riderService';
import { makeSharer, SHARE_TASK, type SharePort } from './features/rider/shareLocation';

/** The one sharer of this phone (D-037). */
export const riderSharer = makeSharer({
  port: Location as unknown as SharePort,
  send: async (lat, lng) => {
    const api = getRiderService();
    if (!api) throw new Error('no rider service');
    return api.sharePosition(lat, lng);
  },
  notice: () => { const s = t(getLang()).riderRun; return { title: s.noticeTitle, body: s.noticeBody }; },
});

// Android calls this task with new readings, also while Google Maps is in front. It must be defined when the app starts.
TaskManager.defineTask(SHARE_TASK, async ({ data }) => {
  const locations = (data as { locations?: { coords: { latitude: number; longitude: number } }[] } | undefined)?.locations;
  if (locations) await riderSharer.onReadings(locations);
});
