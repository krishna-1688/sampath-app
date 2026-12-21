import { useEffect, useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { Share } from 'react-native';
import type { HomeSection, Item } from '@sampath/api';
import { pickName } from '@sampath/shared';
import { ProductView } from '../../src/features/product/ProductView';
import { slotText } from '../../src/features/home/SlotHeader';
import { useLang } from '../../src/i18n';
import { useCart } from '../../src/stores/cart';
import { makeCartHandlers } from '../../src/stores/cartActions';
import { getDiscoveryService } from '../../src/discoveryService';
import { rememberItems, useCached } from '../../src/lib/query';
import { telemetry } from '../../src/lib/telemetry';

// Product page (design 12).
export default function ProductScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const lang = useLang();
  const prod = useCached<Item | null>({ key: `product:${id}`, fetcher: () => { const d = getDiscoveryService(); return d && id ? d.product(id) : Promise.reject(new Error('no service')); } });
  const sim = useCached<Item[]>({ key: `similar:${id}`, fetcher: () => { const d = getDiscoveryService(); return d && id ? d.similar(id) : Promise.reject(new Error('no service')); } });
  const feed = useCached<HomeSection[]>({ key: 'home', fetcher: () => { const d = getDiscoveryService(); return d ? d.homeFeed() : Promise.reject(new Error('no service')); } });
  const item = prod.data;
  const similar = sim.data ?? [];
  const [selected, setSelected] = useState<string>('');

  useEffect(() => {
    const d = getDiscoveryService();
    if (!d || !id) return;
    void d.logView(id).catch(() => {});
  }, [id]);
  useEffect(() => { if (id) telemetry.track('view_product', { product_id: id }); }, [id]);
  useEffect(() => {
    if (!item) return;
    setSelected((cur) => cur || item.suggested_variant_id || item.variants.find((v) => v.available)?.id || item.variants[0]?.id || '');
    void rememberItems([item]);
  }, [item]);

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
  const grid = (feed.data ?? []).find((x) => x.kind === 'category_grid');
  const cat = grid?.kind === 'category_grid' ? grid.items.find((c) => c.id === item.category_id) : undefined;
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
      onSearch={() => router.push('/search' as never)}
      onShare={() => void Share.share({ message: `${pickName(item, lang)} · Sampath Super Market` }).catch(() => undefined)}
      onOpenCategory={(cid) => router.push(`/category/${cid}` as never)}
      categoryName={cat ? pickName(cat, lang) : null}
    />
  );
}
