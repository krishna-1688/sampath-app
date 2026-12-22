import { useEffect, useState } from 'react';
import { getAccountService } from '../../accountService';

// The shop number (shop_contact, 0050) is read once per app start and shared by every "Call the shop".
let cached: string | null | undefined;
let pending: Promise<string | null> | null = null;

export const resetShopPhoneForTests = () => { cached = undefined; pending = null; };

/** The shop's number, or null while unknown or not set by the owner (then the call rows stay hidden). */
export function useShopPhone(): string | null {
  const [phone, setPhone] = useState<string | null>(cached ?? null);
  useEffect(() => {
    if (cached !== undefined) return;
    const svc = getAccountService();
    if (!svc) return;
    pending ??= svc.shop().then((r) => (cached = r.phone ?? null)).catch(() => { pending = null; return null; }); // the next screen tries again
    let live = true;
    void pending.then((p) => { if (live) setPhone(p); });
    return () => { live = false; };
  }, []);
  return phone;
}
