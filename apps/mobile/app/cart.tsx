import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import type { Item, SlotOption } from '@sampath/api';
import { istDate, nextSlot, t } from '@sampath/shared';
import { CartView, type MissingChoice, type PayMode } from '../src/features/cart/CartView';
import { clock, slotTitle } from '../src/features/home/HomeHeader';
import { useQuote } from '../src/features/cart/useQuote';
import { loginTarget } from '../src/auth/guard';
import { useSession } from '../src/auth/session';
import { useLang } from '../src/i18n';
import { useCart } from '../src/stores/cart';
import { useAddressVersion } from '../src/stores/addressVersion';
import { SizeSheetHost } from '../src/features/product/SizeSheetHost';
import { makeCartHandlers } from '../src/stores/cartActions';
import { getDiscoveryService } from '../src/discoveryService';
import { getAddressService } from '../src/addressService';
import { getOrdersService } from '../src/ordersService';
import { useRepeatNotice } from '../src/stores/repeat';
import { usePlaceOrder } from '../src/features/checkout/usePlaceOrder';
import { PlacedView } from '../src/features/checkout/PlacedView';
import { SlotSheet, slotLabelText, type SlotChoice } from '../src/features/checkout/SlotSheet';
import { Sheet } from '../src/ui/Sheet';
import { AppText } from '../src/ui/Text';
import { Button } from '../src/ui/Button';
import { TabShell } from '../src/ui/TabShell';
import { useHomeFeed } from '../src/features/home/useHomeFeed';
import type { OrderErrorCode } from '@sampath/api';
import { labelName } from '../src/features/address/labelName';

const NO_ORDERS = { placeOrder: () => Promise.reject(new Error('no orders service')) };
const errorText = (lang: 'ta' | 'en', c: OrderErrorCode): string => {
  const p = t(lang).placed;
  return ({ unavailable: p.errUnavailable, max_qty: p.errMaxQty, below_min: p.errBelowMin, first_order_call: p.errFirstOrder, too_many_lines: p.errTooMany, no_slot: p.errNoSlot, blocked: p.errBlocked } as Partial<Record<OrderErrorCode, string>>)[c] ?? p.errUnknown;
};

// Cart (designs 14, 14b) and placing the order (M7.6). Payment is taken at the door, so the order is sent as 'cash'
// and the rider records the real UPI/cash split (OQ-33).
export default function CartScreen() {
  const lang = useLang();
  const session = useSession();
  const cart = useCart((c) => c.cart);
  const { quote, error, refresh } = useQuote();
  const [missing, setMissing] = useState<MissingChoice | null>('call'); // design 14 preselects "Call me"
  const [note, setNote] = useState('');
  // Cash stays preselected (OQ-33): the cash limit in place_order keeps applying unless the customer picks UPI.
  const [payMode, setPayMode] = useState<PayMode>('cash');
  const [address, setAddress] = useState<{ label: string; line: string } | null>(null);
  const [suggestions, setSuggestions] = useState<Item[]>([]);
  const [slots, setSlots] = useState<SlotOption[]>([]);
  const [slotOpen, setSlotOpen] = useState(false);
  const [slot, setSlot] = useState<SlotChoice | null>(null);
  const [pending, setPending] = useState<SlotChoice | null>(null);
  const [placedCount, setPlacedCount] = useState<number | undefined>(undefined);
  const today = istDate(new Date());
  const [offline, setOffline] = useState(false);
  const addressVersion = useAddressVersion((s) => s.version);
  const flow = usePlaceOrder({ api: getOrdersService() ?? NO_ORDERS, addressId: null, missingRule: missing ?? 'call', payMode, slot: slot ?? undefined, note });
  const signedIn = !!session && !session.expired;
  const preview = nextSlot(new Date());
  // 14b: "From your last order" reuses the home feed's buy-again items (same cache as Home and Search).
  const feed = useHomeFeed();
  const again = (feed.data ?? []).find((x) => x.kind === 'buy_again');
  const lastOrder = signedIn && again?.kind === 'buy_again' ? again.items : [];
  const emptyNote = (() => {
    const c = t(lang).cartPage;
    const tpl = (preview.day === 'today' ? c.emptyToday : c.emptyTomorrow).replace('{start}', clock(preview.start)).replace('{end}', clock(preview.end));
    const [before, after] = tpl.split('{time}');
    return { before: before ?? '', time: clock(preview.cutoff), after: after ?? '' };
  })();
  useEffect(() => {
    if (!signedIn) { setAddress(null); return; }
    let live = true;
    void getAddressService()?.mine().then((list) => {
      const a = list.find((x) => x.is_default) ?? list[0];
      if (live) setAddress(a ? { label: a.label, line: [a.landmark, a.village].filter(Boolean).join(', ') } : null);
    }).catch(() => undefined);
    return () => { live = false; };
  }, [signedIn, addressVersion]);

  const notice = useRepeatNotice((r) => r.notice);
  const place = async () => {
    const addresses = getAddressService();
    if (!addresses) return;
    setOffline(false);
    try {
      const mine = await addresses.mine();
      if (mine.length === 0) return router.push('/address/pin' as never);
      // M6.5: the default chosen in Account; without one, the newest (M7.6).
      setPlacedCount(cart.length);
      await flow.place((mine.find((a) => a.is_default) ?? mine[0]!).id);
    } catch {
      setOffline(true); // no answer is not the same as "no address saved"
    }
  };
  const openSlots = async () => {
    const o = getOrdersService();
    if (!o) return;
    try { setSlots(await o.availableSlots('cart')); setPending(slot); setSlotOpen(true); } catch { /* the sheet simply does not open; the server still picks the earliest slot */ }
  };

  useEffect(() => {
    const d = getDiscoveryService();
    if (!d || cart.length === 0) return setSuggestions([]);
    let live = true;
    d.cartSuggestions(cart).then((items) => { if (live) setSuggestions(items); }).catch(() => { if (live) setSuggestions([]); });
    return () => { live = false; };
  }, [cart]);
  // The server prices a line at the most it allows; the cart must ask for the same, or the order is refused.
  useEffect(() => {
    for (const l of quote?.lines ?? []) {
      if (l.issue === 'max_qty' && l.qty > 0 && useCart.getState().qty(l.variant_id) === l.asked_qty && l.qty < l.asked_qty)
        useCart.getState().change({ variantId: l.variant_id, productId: l.product_id }, l.qty - l.asked_qty, l.qty);
    }
  }, [quote]);

  const handlers = makeCartHandlers((variantId) => {
    const line = quote?.lines.find((l) => l.variant_id === variantId);
    if (line) return { productId: line.product_id, maxQty: 99 };
    for (const it of [...suggestions, ...lastOrder]) {
      const v = it.variants.find((x) => x.id === variantId);
      if (v) return { productId: it.id, maxQty: v.max_qty };
    }
    return undefined;
  });

  if (flow.order && flow.state === 'done')
    return <PlacedView lang={lang} order={flow.order} today={today} payMode={payMode} missingRule={missing ?? 'call'} itemCount={placedCount}
      address={address ? `${labelName(lang, address.label)} · ${address.line}` : null} onTrack={() => router.replace('/orders' as never)} onHome={() => router.replace('/' as never)} />;

  const content = (
    <View style={{ flex: 1 }}>
    <SizeSheetHost items={[...suggestions, ...lastOrder]} lang={lang} onAdd={handlers.onAdd} onChange={handlers.onChange} onRemove={handlers.onRemove}>
    {(sizes) => (
    <CartView
      quote={quote}
      empty={cart.length === 0}
      error={error}
      lang={lang}
      signedIn={signedIn}
      onBack={() => (router.canGoBack?.() ? router.back() : router.replace('/' as never))}
      cutoff={!slot && preview.minutesToCutoff != null ? clock(preview.cutoff) : null}
      payMode={payMode}
      onPayMode={setPayMode}
      address={address}
      onChangeAddress={() => router.push('/account/addresses' as never)}
      emptyNote={emptyNote}
      lastOrder={lastOrder}
      onRepeatAll={() => router.push('/orders' as never)}
      imageOf={(id) => quote?.lines.find((l) => l.product_id === id)?.image ?? suggestions.find((i) => i.id === id)?.image ?? null}
      arrives={`${t(lang).product.arrives} ${slot ? slotLabelText(slot, today, lang) : slotTitle(new Date(), lang)}`}
      missing={missing}
      note={note}
      suggestions={suggestions}
      qtyOf={(v) => cart.find((l) => l.variantId === v)?.qty ?? 0}
      onMissing={setMissing}
      onNote={setNote}
      onChange={handlers.onChange}
      onRemove={handlers.onRemove}
      onAdd={handlers.onAdd}
      onPlace={() => void place()}
      onLogin={() => router.push(loginTarget('/cart') as never)}
      onRetry={() => void refresh()}
      onChangeSlot={() => void openSlots()}
      onAddMore={() => router.push('/' as never)}
      onAddList={() => router.push('/list-photo' as never)}
      onBrowse={() => router.push('/' as never)}
      onOpenProduct={(id) => router.push(`/product/${id}` as never)}
      onOpenSizes={sizes.onOpenSizes}
      onNotify={sizes.onNotify}
    />
    )}
    </SizeSheetHost>
    <Sheet visible={!!notice} onClose={() => useRepeatNotice.getState().set(null)} title={t(lang).repeatNotice.title}>
      {notice && notice.added < 0 ? <AppText variant="body">{t(lang).repeatNotice.error}</AppText> : null}
      {notice && notice.added === 0 ? <AppText variant="body">{t(lang).repeatNotice.none}</AppText> : null}
      {notice && notice.added > 0 ? <AppText variant="bodyStrong">{t(lang).repeatNotice.added.replace('{n}', String(notice.added))}</AppText> : null}
      {notice && notice.skipped.length > 0 ? <AppText variant="body">{t(lang).repeatNotice.skipped + ' ' + notice.skipped.map((s) => (lang === 'ta' ? s.name_ta : s.name_en)).join(', ')}</AppText> : null}
      {notice && notice.capped.length > 0 ? <AppText variant="body">{t(lang).repeatNotice.capped + ' ' + notice.capped.map((s) => (lang === 'ta' ? s.name_ta : s.name_en)).join(', ')}</AppText> : null}
      <Button label={t(lang).repeatNotice.ok} onPress={() => useRepeatNotice.getState().set(null)} />
    </Sheet>
    <SlotSheet visible={slotOpen} lang={lang} today={today} slots={slots} selected={pending}
      cutoff={preview.minutesToCutoff != null ? clock(preview.cutoff) : null}
      onClose={() => setSlotOpen(false)} onSelect={setPending} onConfirm={(c) => { setSlot(c); setSlotOpen(false); }} />
    <Sheet visible={flow.state === 'moved'} onClose={flow.acceptMove} title={t(lang).placed.movedTitle}>
      <AppText variant="body">{t(lang).placed.movedBody}</AppText>
      {flow.order ? <AppText variant="bodyStrong">{flow.order.slot_day} · {flow.order.slot_part === 'morning' ? t(lang).slotSheet.morning : t(lang).slotSheet.evening}</AppText> : null}
      <Button label={t(lang).placed.ok} onPress={flow.acceptMove} />
    </Sheet>
    <Sheet visible={offline || (flow.state === 'error' && flow.errorCode !== 'bad_address')} onClose={() => { setOffline(false); flow.dismiss(); }} title={t(lang).placed.retry}>
      <AppText variant="body">{errorText(lang, offline ? 'unknown' : flow.errorCode ?? 'unknown')}</AppText>
      <Button label={t(lang).placed.retry} onPress={() => void place()} />
    </Sheet>
    </View>
  );
  // 14b shows the bottom bar on the empty cart.
  return cart.length === 0 ? <TabShell active="home" away>{content}</TabShell> : content;
}
