import { useCallback, useEffect, useState } from 'react';
import type { Quote } from '@sampath/api';
import { useCart } from '../../stores/cart';
import { getDiscoveryService } from '../../discoveryService';

/** The cart screen shows what cart_quote says; the phone never works out a price (D-005). */
export function useQuote() {
  const cart = useCart((s) => s.cart);
  const [quote, setQuote] = useState<Quote | null>(null);
  const [error, setError] = useState(false);
  const [loading, setLoading] = useState(false);

  const refresh = useCallback(async () => {
    const d = getDiscoveryService();
    if (!d || cart.length === 0) {
      setQuote(null);
      return;
    }
    setLoading(true);
    try {
      setQuote(await d.quote(cart));
      setError(false);
    } catch {
      setError(true); // the cart itself is untouched
    } finally {
      setLoading(false);
    }
  }, [cart]);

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
