import { useEffect, useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import type { Item } from '@sampath/api';
import { ProductView } from '../../src/features/product/ProductView';
import { slotText } from '../../src/features/home/SlotHeader';
import { useLang } from '../../src/i18n';
import { useCart } from '../../src/stores/cart';
import { makeCartHandlers } from '../../src/stores/cartActions';
import { getDiscoveryService } from '../../src/discoveryService';

// Product page (design 12).
export default function ProductScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const lang = useLang();
  const [item, setItem] = useState<Item | null>(null);
  const [similar, setSimilar] = useState<Item[]>([]);
  const [selected, setSelected] = useState<string>('');

  useEffect(() => {
    const d = getDiscoveryService();
    if (!d || !id) return;
    void d.logView(id).catch(() => {});
    d.product(id).then((p) => {
      setItem(p);
      setSelected(p?.suggested_variant_id ?? p?.variants.find((v) => v.available)?.id ?? p?.variants[0]?.id ?? '');
    }).catch(() => {});
    d.similar(id).then(setSimilar).catch(() => {});
  }, [id]);

  const cart = useCart((c) => c.cart);
  if (!item) return null;
  const noop = () => {};
  const handlers = makeCartHandlers((variantId) => {
    for (const it of [item, ...similar]) {
      const v = it.variants.find((x) => x.id === variantId);
      if (v) return { productId: it.id, maxQty: v.max_qty };
    }
    return undefined;
  });
  const qtyOf = (v: string) => cart.find((l) => l.variantId === v)?.qty ?? 0;
  return (
    <ProductView
      item={item}
      lang={lang}
      selectedId={selected}
      qty={qtyOf(selected)}
      similar={similar}
      arrives={slotText(new Date(), lang)}
      qtyOf={qtyOf}
      onSelect={setSelected}
      onAdd={handlers.onAdd}
      onChange={handlers.onChange}
      onRemove={handlers.onRemove}
      onOpenCart={() => router.push('/cart' as never)}
      onBack={() => router.back()}
      onOpenProduct={(pid) => router.push(`/product/${pid}` as never)}
      onOpenSizes={noop}
      onNotify={noop}
    />
  );
}
