import { useSyncExternalStore } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { DEFAULT_LANG, t, type Lang } from '@sampath/shared';

export const LANG_KEY = 'sampath.lang';

let current: Lang = DEFAULT_LANG;
let chosen = false;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

const isLang = (v: unknown): v is Lang => v === 'ta' || v === 'en';

/** Reads the saved language (Tamil on first launch or if the saved value is unusable). */
export async function loadLang(): Promise<Lang> {
  const saved = await AsyncStorage.getItem(LANG_KEY);
  chosen = isLang(saved);
  current = isLang(saved) ? saved : DEFAULT_LANG;
  emit();
  return current;
}

/** Switches every string at once and saves the choice on the phone. */
export async function setLang(lang: Lang): Promise<void> {
  current = lang;
  chosen = true;
  emit();
  await AsyncStorage.setItem(LANG_KEY, lang);
}

/** True once the user has picked a language (saved on the phone). */
export const isLangChosen = (): boolean => chosen;

export const getLang = (): Lang => current;

const subscribe = (cb: () => void) => {
  listeners.add(cb);
  return () => listeners.delete(cb);
};

export const useLang = (): Lang => useSyncExternalStore(subscribe, getLang, getLang);
export const useStrings = () => t(useLang());

export function resetLangForTests() {
  current = DEFAULT_LANG;
  chosen = false;
  emit();
}
