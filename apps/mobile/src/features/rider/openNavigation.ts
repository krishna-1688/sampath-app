import { navigateAppUrl, navigateUrl, type Spot } from '@sampath/shared';

/** Starts guiding to the house: the Google Maps app on Android, else the web link. False when the phone can open neither. */
export async function openNavigation(open: (url: string) => Promise<unknown>, to: Spot, os: string): Promise<boolean> {
  const urls = [os === 'android' ? navigateAppUrl(to.lat, to.lng) : null, navigateUrl(to.lat, to.lng)];
  for (const url of urls) {
    if (!url) continue;
    try { await open(url); return true; } catch { /* no app for this link: try the next */ }
  }
  return false;
}
