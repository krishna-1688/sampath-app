import { useCallback, useEffect, useRef, useState } from 'react';
import type { Quote } from '@sampath/api';
import { useCart } from '../../stores/cart';
import { useAddressVersion } from '../../stores/addressVersion';
import { useSession } from '../../auth/session';
import { getDiscoveryService } from '../../discoveryService';

/** The cart screen shows what cart_quote says; the phone never works out a price (D-005). */
export function useQuote() {
  const cart = useCart((s) => s.cart);
  const [quote, setQuote] = useState<Quote | null>(null);
  const [error, setError] = useState(false);
  const [loading, setLoading] = useState(false);
  const latest = useRef(0);
  // The fee depends on the default address, so signing in or changing an address asks again.
  const session = useSession();
  const who = session && !session.expired ? session.phone ?? 'signed-in' : null;
  const addresses = useAddressVersion((s) => s.version);

  const refresh = useCallback(async () => {
    const d = getDiscoveryService();
    const mine = ++latest.current; // only the newest question may answer
    if (!d || cart.length === 0) {
      setQuote(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const q = await d.quote(cart);
      if (mine !== latest.current) return;
      setQuote(q);
      setError(false);
    } catch {
      if (mine === latest.current) setError(true); // the cart itself is untouched
    } finally {
      if (mine === latest.current) setLoading(false);
    }
  }, [cart, who, addresses]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  return {
    quote,
    error,
    loading,
    refresh,
    unavailable: quote ? quote.lines.filter((l) => !l.available).map((l) => l.variant_id) : [],
    /** No zone yet (signed out, no address): fee and free-delivery gap come after the location is set. */
    needsLocation: !!quote && !quote.zone,
  };
}
