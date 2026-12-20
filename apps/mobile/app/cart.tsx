import { useEffect, useState } from 'react';
import { router } from 'expo-router';
import type { Item } from '@sampath/api';
import { CartView, type MissingChoice } from '../src/features/cart/CartView';
import { useQuote } from '../src/features/cart/useQuote';
import { slotText } from '../src/features/home/SlotHeader';
import { loginTarget } from '../src/auth/guard';
import { useSession } from '../src/auth/session';
import { useLang } from '../src/i18n';
import { useCart } from '../src/stores/cart';
import { makeCartHandlers } from '../src/stores/cartActions';
import { getDiscoveryService } from '../src/discoveryService';

// Cart (designs 14, 14b). Placing the order is wired in M7.6.
export default function CartScreen() {
  const lang = useLang();
  const session = useSession();
  const cart = useCart((c) => c.cart);
  const { quote, error, refresh } = useQuote();
  const [missing, setMissing] = useState<MissingChoice | null>('call'); // design 14 preselects "Call me"
  const [note, setNote] = useState('');
  const [suggestions, setSuggestions] = useState<Item[]>([]);

  useEffect(() => {
    const d = getDiscoveryService();
    if (!d || cart.length === 0) return setSuggestions([]);
    d.cartSuggestions(cart).then(setSuggestions).catch(() => setSuggestions([]));
  }, [cart]);

  const handlers = makeCartHandlers((variantId) => {
    const line = quote?.lines.find((l) => l.variant_id === variantId);
    if (line) return { productId: line.product_id, maxQty: 99 };
    for (const it of suggestions) {
      const v = it.variants.find((x) => x.id === variantId);
      if (v) return { productId: it.id, maxQty: v.max_qty };
    }
    return undefined;
  });
  const noop = () => {};

  return (
    <CartView
      quote={quote}
      empty={cart.length === 0}
      error={error}
      lang={lang}
      signedIn={!!session && !session.expired}
      arrives={slotText(new Date(), lang)}
      missing={missing}
      note={note}
      suggestions={suggestions}
      qtyOf={(v) => cart.find((l) => l.variantId === v)?.qty ?? 0}
      onMissing={setMissing}
      onNote={setNote}
      onChange={handlers.onChange}
      onRemove={handlers.onRemove}
      onAdd={handlers.onAdd}
      onPlace={noop /* TODO(M7.6): place_order */}
      onLogin={() => router.push(loginTarget('/cart') as never)}
      onRetry={() => void refresh()}
      onChangeSlot={noop /* TODO(M7.4): slot sheet */}
      onAddMore={() => router.push('/' as never)}
      onAddList={() => router.push('/list-photo' as never)}
      onBrowse={() => router.push('/' as never)}
      onOpenProduct={(id) => router.push(`/product/${id}` as never)}
      onOpenSizes={noop}
      onNotify={noop}
    />
  );
}
