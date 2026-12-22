import { router } from 'expo-router';

/** Back, or to `fallback` when this page was opened directly (a notification, a link, a replaced page). */
export const goBack = (fallback = '/'): void => {
  if (router.canGoBack?.() ?? true) router.back();
  else router.replace(fallback as never);
};
