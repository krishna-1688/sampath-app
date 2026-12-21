import { useCallback, useRef, useState } from 'react';
import { ListError, type SubmitListInput } from '@sampath/api';
import { telemetry } from '../../lib/telemetry';

export const MAX_LIST_PHOTOS = 5;

/** The photos taken so far (design 20): at most five, no duplicates, order kept. */
export function useListPhotos() {
  const [photos, setPhotos] = useState<string[]>([]);
  const add = useCallback((uri: string) => setPhotos((p) => (p.length >= MAX_LIST_PHOTOS || p.includes(uri) ? p : [...p, uri])), []);
  const remove = useCallback((i: number) => setPhotos((p) => p.filter((_, j) => j !== i)), []);
  return { photos, add, remove, full: photos.length >= MAX_LIST_PHOTOS };
}

export interface SendListDeps {
  uid: string;
  /** A fresh folder name for one send (the order does not exist before the photos do, D-017). */
  newDraft: () => string;
  key: () => string;
  /** Shrinks a photo (about 1280 px, JPEG 0.6) and returns the new file address. */
  compress: (uri: string) => Promise<string>;
  upload: (path: string, uri: string) => Promise<void>;
  api: { submit: (i: SubmitListInput) => Promise<{ order_id: number; slot_day: string; slot_part: string; repeat: boolean }> };
}
export interface SendListInput { photos: string[]; addressId: string; note: string | null; missingRule: 'call' | 'replace' | 'remove'; payMode: 'cash' | 'upi'; trust?: boolean; slot?: SubmitListInput['slot'] }

/**
 * Design 21: upload every photo, then submit the list. A retry after a failure reuses the same draft folder and idempotency key,
 * so a half-finished send never leaves two orders behind.
 */
export function useSendList(deps: SendListDeps) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [orderId, setOrderId] = useState<number | null>(null);
  const [sentPaths, setSentPaths] = useState<string[]>([]);
  const lock = useRef(false);
  const attempt = useRef<{ draft: string; key: string } | null>(null);
  const d = useRef(deps);
  d.current = deps;

  const send = useCallback(async (i: SendListInput) => {
    if (lock.current) return;
    if (i.photos.length === 0) { setError('no_photos'); return; }
    lock.current = true;
    setBusy(true);
    setError(null);
    try {
      attempt.current ??= { draft: d.current.newDraft(), key: d.current.key() };
      const { draft, key } = attempt.current;
      const paths: string[] = [];
      try {
        for (let n = 0; n < i.photos.length; n++) {
          const small = await d.current.compress(i.photos[n]!);
          const path = `${d.current.uid}/${draft}/${n + 1}.jpg`;
          await d.current.upload(path, small);
          paths.push(path);
        }
      } catch {
        setError('upload');
        return;
      }
      try {
        const r = await d.current.api.submit({ addressId: i.addressId, paths, note: i.note, missingRule: i.missingRule, payMode: i.payMode, trust: i.trust, slot: i.slot, key });
        setOrderId(r.order_id);
        telemetry.track('submit_list', { order_id: r.order_id, photos: paths.length });
        setSentPaths(paths);
        attempt.current = null;
      } catch (e) {
        setError(e instanceof ListError ? e.code : 'unknown');
      }
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }, []);

  return { send, busy, error, orderId, sentPaths };
}
