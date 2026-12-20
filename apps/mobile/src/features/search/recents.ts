import AsyncStorage from '@react-native-async-storage/async-storage';

export const RECENT_KEY = 'sampath.recentSearches';
export const RECENT_MAX = 10;

export async function loadRecents(): Promise<string[]> {
  try {
    const raw = await AsyncStorage.getItem(RECENT_KEY);
    const v: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

/** Newest first, no duplicates (ignoring case), at most RECENT_MAX. */
export async function addRecent(text: string): Promise<string[]> {
  const q = text.trim();
  if (!q) return loadRecents();
  const next = [q, ...(await loadRecents()).filter((r) => r.toLowerCase() !== q.toLowerCase())].slice(0, RECENT_MAX);
  await AsyncStorage.setItem(RECENT_KEY, JSON.stringify(next));
  return next;
}

export const clearRecents = () => AsyncStorage.removeItem(RECENT_KEY);
