import { useCallback, useEffect, useRef, useState } from 'react';
import { AddressError, type AddressEdit, type SavedAddress } from '@sampath/api';
import type { AddressService } from '../../addressService';
import { bumpAddresses, useAddressVersion } from '../../stores/addressVersion';

type Api = Pick<AddressService, 'mine' | 'setDefault' | 'update' | 'remove'>;

/** M6.5: the customer's saved addresses (default first) and the changes they can make. Every change reloads from the server. */
export function useAddresses(api: Api | null) {
  const [addresses, setAddresses] = useState<SavedAddress[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const ref = useRef(api);
  ref.current = api;
  const running = useRef(false);

  const reload = useCallback(async () => {
    const a = ref.current;
    if (!a) { setError('load'); setLoading(false); return; }
    try { setAddresses(await a.mine()); setError((e) => (e === 'load' ? null : e)); } catch { setError('load'); } finally { setLoading(false); }
  }, []);
  // Also after an address was added on the map screens.
  const version = useAddressVersion((s) => s.version);
  useEffect(() => { if (!running.current) void reload(); }, [reload, version]);

  const act = async (fn: (a: Api) => Promise<unknown>): Promise<boolean> => {
    const a = ref.current;
    if (!a || running.current) return false;
    running.current = true; setBusy(true); setError(null);
    let ok = true;
    try { await fn(a); } catch (e) { ok = false; setError(e instanceof AddressError && e.code !== 'unknown' ? e.code : 'save'); }
    if (ok) bumpAddresses();
    await reload();
    running.current = false; setBusy(false);
    return ok;
  };
  return {
    addresses, loading, error, busy, reload,
    makeDefault: (id: string) => act((a) => a.setDefault(id)),
    update: (id: string, e: AddressEdit) => act((a) => a.update(id, e)),
    remove: (id: string) => act((a) => a.remove(id)),
  };
}
