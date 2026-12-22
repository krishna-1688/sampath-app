import { useEffect, useState } from 'react';
import { goBack } from '../../src/ui/goBack';
import { router, useLocalSearchParams } from 'expo-router';
import { Share, View } from 'react-native';
import type { Item } from '@sampath/api';
import { colors, pickName, t } from '@sampath/shared';
import { ProductView } from '../../src/features/product/ProductView';
import { slotText } from '../../src/features/home/SlotHeader';
import { SizeSheetHost } from '../../src/features/product/SizeSheetHost';
import { EmptyState } from '../../src/ui/EmptyState';
import { Header } from '../../src/ui/Header';
import { Skeleton } from '../../src/ui/Skeleton';
import { Screen } from '../../src/ui/Screen';
import { useLang } from '../../src/i18n';
import { useCart } from '../../src/stores/cart';
import { makeCartHandlers } from '../../src/stores/cartActions';
import { getDiscoveryService } from '../../src/discoveryService';
import { rememberItems, useCached } from '../../src/lib/query';
import { useHomeFeed } from '../../src/features/home/useHomeFeed';
import { telemetry } from '../../src/lib/telemetry';

// Product page (design 12).
export default function ProductScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const lang = useLang();
  const prod = useCached<Item | null>({ key: `product:${id}`, fetcher: () => { const d = getDiscoveryService(); return d && id ? d.product(id) : Promise.reject(new Error('no service')); } });
  const sim = useCached<Item[]>({ key: `similar:${id}`, fetcher: () => { const d = getDiscoveryService(); return d && id ? d.similar(id) : Promise.reject(new Error('no service')); } });
  const feed = useHomeFeed();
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
  if (!item) {
    const s = t(lang);
    // Not loading any more: the network failed, or the product is no longer sold.
    const missing = <EmptyState title={prod.offline ? s.product.loadError : s.product.gone} actionLabel={s.cartPage.retry} onAction={() => void prod.reload()} />;
    return (
      <Screen background={colors.white}>
        <Header onBack={() => goBack()} backLabel={s.product.back} />
        {prod.loading ? <View style={{ padding: 16, gap: 16 }}><Skeleton rows={1} rowHeight={300} /><Skeleton rows={4} rowHeight={34} /></View> : missing}
      </Screen>
    );
  }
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
    <SizeSheetHost items={[item, ...similar]} lang={lang} onAdd={handlers.onAdd} onChange={handlers.onChange} onRemove={handlers.onRemove}>
    {(sizes) => (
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
      onBack={() => goBack()}
      onOpenProduct={(pid) => router.push(`/product/${pid}` as never)}
      onOpenSizes={sizes.onOpenSizes}
      onNotify={sizes.onNotify}
      onSearch={() => router.push('/search' as never)}
      onShare={() => void Share.share({ message: `${pickName(item, lang)} · Sampath Super Market` }).catch(() => undefined)}
      onOpenCategory={(cid) => router.push(`/category/${cid}` as never)}
      categoryName={cat ? pickName(cat, lang) : null}
    />
    )}
    </SizeSheetHost>
  );
}
