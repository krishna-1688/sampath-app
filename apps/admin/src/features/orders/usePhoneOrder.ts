import { useCallback, useEffect, useRef, useState } from 'react';
import { PhoneOrderError, type FoundCustomer, type PhoneOrderInput, type SlotOption } from '@sampath/api';
import type { Item, Quote } from '@sampath/api';

interface Api {
  findCustomer(phone: string): Promise<FoundCustomer | null>;
  search(q: string): Promise<{ items: Item[] }>;
  quote(items: { variant_id: string; qty: number }[], zone?: string): Promise<Quote>;
  slots(): Promise<SlotOption[]>;
  placePhoneOrder(i: PhoneOrderInput): Promise<{ order_id: number; slot_day: string; slot_part: string; total: number; repeat: boolean }>;
}
type Line = { variant_id: string; qty: number };
type Placed = { order_id: number; slot_day: string; slot_part: string; total: number; repeat: boolean };

/** The new phone order screen's state (M9.3). Same quote and slot calls as the app; the server decides everything on place. */
export function usePhoneOrder({ api, newKey }: { api: Api; newKey: () => string }) {
  const [customer, setCustomer] = useState<FoundCustomer | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [addressId, setAddressId] = useState<string | null>(null);
  const [results, setResults] = useState<Item[]>([]);
  const [known, setKnown] = useState<Record<string, { name_ta: string; name_en: string; size: string }>>({});
  const [lines, setLines] = useState<Line[]>([]);
  const [quote, setQuote] = useState<Quote | null>(null);
  const [slots, setSlots] = useState<SlotOption[]>([]);
  const [slot, setSlot] = useState<{ day: string; part: 'morning' | 'evening' } | undefined>(undefined);
  const [missingRule, setMissingRule] = useState<'call' | 'replace' | 'remove'>('call');
  const [payMode, setPayMode] = useState<'cash' | 'upi'>('cash');
  const [placed, setPlaced] = useState<Placed | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const key = useRef<string | null>(null);
  const apiRef = useRef(api);
  apiRef.current = api;
  const quoteSeq = useRef(0);
  const searchSeq = useRef(0);

  const zone = customer?.addresses.find((a) => a.id === addressId)?.zone ?? undefined;

  const requote = useCallback(async (ls: Line[], z: string | undefined) => {
    const seq = ++quoteSeq.current;
    if (ls.length === 0) { setQuote(null); return; }
    try {
      const q = await apiRef.current.quote(ls, z);
      if (seq === quoteSeq.current) setQuote(q);
    } catch {
      if (seq === quoteSeq.current) setQuote(null);
    }
  }, []);

  useEffect(() => { void apiRef.current.slots().then(setSlots, () => setSlots([])); }, []);

  const lookup = useCallback(async (phone: string) => {
    setError(null);
    try {
      const c = await apiRef.current.findCustomer(phone);
      setCustomer(c);
      setNotFound(c === null);
      const only = c && c.addresses.length === 1 ? c.addresses[0]! : null;
      setAddressId(only?.id ?? null);
      void requote(lines, only?.zone ?? undefined); // the fee depends on the zone
    } catch {
      setError('unknown');
    }
  }, [lines, requote]);

  const chooseAddress = useCallback((id: string) => {
    setAddressId(id);
    const z = customer?.addresses.find((a) => a.id === id)?.zone ?? undefined;
    void requote(lines, z);
  }, [customer, lines, requote]);

  const search = useCallback(async (q: string) => {
    const mine = ++searchSeq.current;
    let items: Item[] = [];
    try { items = q.trim() === '' ? [] : (await apiRef.current.search(q)).items; } catch { if (mine === searchSeq.current) setError('unknown'); return; }
    if (mine !== searchSeq.current) return; // a slow answer for older words
    setResults(items);
    setKnown((k) => ({ ...k, ...Object.fromEntries(items.flatMap((i) => i.variants.map((v) => [v.id, { name_ta: i.name_ta, name_en: i.name_en, size: v.size }]))) }));
  }, []);

  const setQty = useCallback(async (variantId: string, qty: number) => {
    const next = qty <= 0 ? lines.filter((l) => l.variant_id !== variantId) : lines.some((l) => l.variant_id === variantId) ? lines.map((l) => (l.variant_id === variantId ? { ...l, qty } : l)) : [...lines, { variant_id: variantId, qty }];
    setLines(next);
    await requote(next, zone);
  }, [lines, zone, requote]);

  const canPlace = !!customer && !customer.blocked && !!addressId && lines.length > 0 && !!quote && !quote.below_min && !placed;

  const place = useCallback(async () => {
    if (!canPlace || lock.current || !customer || !addressId) return;
    lock.current = true;
    setBusy(true);
    setError(null);
    key.current ??= newKey();
    try {
      setPlaced(await apiRef.current.placePhoneOrder({ userId: customer.id, addressId, lines, missingRule, payMode, slot, key: key.current }));
    } catch (e) {
      setError(e instanceof PhoneOrderError ? e.code : 'unknown');
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }, [canPlace, customer, addressId, lines, missingRule, payMode, slot, newKey]);

  const reset = useCallback(() => {
    setCustomer(null); setNotFound(false); setAddressId(null); setResults([]); setLines([]); setQuote(null); setSlot(undefined);
    setMissingRule('call'); setPayMode('cash'); setPlaced(null); setError(null); key.current = null;
  }, []);

  return { customer, notFound, blocked: !!customer?.blocked, addressId, results, known, lines, quote, slots, slot, missingRule, payMode, placed, error, busy, canPlace,
    lookup, chooseAddress, search, setQty, setSlot, setMissingRule, setPayMode, place, reset };
}
