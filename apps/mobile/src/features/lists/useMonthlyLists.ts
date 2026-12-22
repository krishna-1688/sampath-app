import { useCallback, useEffect, useRef, useState } from 'react';
import { ListError, type SavedList, type SubmitListInput } from '@sampath/api';

export interface MonthlyDeps {
  uid: string;
  api: {
    mySaved(): Promise<SavedList[]>;
    deleteSaved(id: string): Promise<boolean>;
    setReminder(id: string, day: number | null): Promise<boolean>;
    saveMonthly(name: string, paths: string[], note: string | null, day: number | null): Promise<string>;
    submit(i: SubmitListInput): Promise<{ order_id: number; slot_day: string; slot_part: string; repeat: boolean }>;
  };
  /** Copies one stored photo to a new path (storage copy: the new file is its own, not shared). */
  copy(from: string, to: string): Promise<void>;
  newDraft: () => string;
  key: () => string;
}
export interface SendAgainOptions { addressId: string; missingRule: 'call' | 'replace' | 'remove'; payMode: 'cash' | 'upi' }

/** The customer's saved monthly lists (design 25): send again in one tap, remove, change the reminder day, save a sent list. */
export function useMonthlyLists(deps: MonthlyDeps) {
  const [lists, setLists] = useState<SavedList[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sentOrderId, setSentOrderId] = useState<number | null>(null);
  const lock = useRef(false);
  const attempts = useRef(new Map<string, { draft: string; key: string; copied: Set<string> }>());
  const d = useRef(deps);
  d.current = deps;

  const reload = useCallback(async () => {
    try { setLists(await d.current.api.mySaved()); } catch { setError('unknown'); }
  }, []);
  useEffect(() => { void reload(); }, [reload]);

  const sendAgain = useCallback(async (id: string, o: SendAgainOptions) => {
    if (lock.current) return;
    const s = lists.find((x) => x.id === id);
    if (!s) return;
    lock.current = true;
    setBusy(id);
    setError(null);
    try {
      if (!attempts.current.has(id)) attempts.current.set(id, { draft: d.current.newDraft(), key: d.current.key(), copied: new Set() });
      const { draft, key, copied } = attempts.current.get(id)!;
      const paths: string[] = [];
      try {
        for (let n = 0; n < s.paths.length; n++) {
          const to = `${d.current.uid}/${draft}/${n + 1}.jpg`;
          // storage refuses to copy onto an existing file, so a retry skips what already went over
          if (!copied.has(to)) { await d.current.copy(s.paths[n]!, to); copied.add(to); }
          paths.push(to);
        }
      } catch {
        setError('upload');
        return;
      }
      try {
        const r = await d.current.api.submit({ addressId: o.addressId, paths, note: s.note, missingRule: o.missingRule, payMode: o.payMode, key });
        setSentOrderId(r.order_id);
        attempts.current.delete(id);
      } catch (e) {
        setError(e instanceof ListError ? e.code : 'unknown');
      }
    } finally {
      lock.current = false;
      setBusy(null);
    }
  }, [lists]);

  const remove = useCallback(async (id: string) => {
    try { await d.current.api.deleteSaved(id); } catch { setError('unknown'); }
    await reload();
  }, [reload]);

  const setDay = useCallback(async (id: string, day: number | null) => {
    try { await d.current.api.setReminder(id, day); } catch { setError('unknown'); }
    await reload();
  }, [reload]);

  /** Saves photos of a list that was just sent: copies them under {uid}/saved/ first, so the nightly cleanup never removes them. */
  const saveFrom = useCallback(async (name: string, sentPaths: string[], note: string | null, day: number | null): Promise<boolean> => {
    try {
      const folder = d.current.newDraft();
      const paths: string[] = [];
      for (let n = 0; n < sentPaths.length; n++) {
        const to = `${d.current.uid}/saved/${folder}/${n + 1}.jpg`;
        await d.current.copy(sentPaths[n]!, to);
        paths.push(to);
      }
      await d.current.api.saveMonthly(name, paths, note, day);
      await reload();
      return true;
    } catch {
      return false;
    }
  }, [reload]);

  return { lists, busy, error, sentOrderId, sendAgain, remove, setDay, saveFrom, reload };
}
