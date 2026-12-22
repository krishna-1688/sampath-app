import { useSyncExternalStore } from 'react';
import type { Lang } from '@sampath/shared';

// The shop app opens in English (D-035, Krishna 22 Dec 2026); the customer and rider app stays Tamil first. The choice is kept per tablet.
const KEY = 'admin-lang';
const read = (): Lang => {
  try { return localStorage.getItem(KEY) === 'ta' ? 'ta' : 'en'; } catch { return 'en'; } // storage can be switched off in the browser
};
const show = (l: Lang) => { if (typeof document !== 'undefined') document.documentElement.lang = l; };

let current: Lang = read();
show(current);
const listeners = new Set<() => void>();
export const getLang = (): Lang => current;
export function setLang(l: Lang): void {
  current = l;
  show(l);
  try { localStorage.setItem(KEY, l); } catch { /* the choice then lasts until the page is closed */ }
  listeners.forEach((f) => f());
}
const subscribe = (cb: () => void) => (listeners.add(cb), () => listeners.delete(cb));
/** The language of the shop app; a page that was given one uses that. */
export function useLang(given?: Lang): Lang {
  const chosen = useSyncExternalStore(subscribe, getLang, getLang);
  return given ?? chosen;
}
