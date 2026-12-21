import { useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import type { SortKey } from '@sampath/api';
import { CategoryView } from '../../src/features/category/CategoryView';
import { useCategoryListing } from '../../src/features/category/useCategoryListing';
import { useLang } from '../../src/i18n';
import { useCart } from '../../src/stores/cart';
import { SizeSheetHost } from '../../src/features/product/SizeSheetHost';
import { makeCartHandlers } from '../../src/stores/cartActions';

// Category listing (design 9). The sub-category rail waits for a category-tree RPC (OQ-27).
export default function CategoryScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const lang = useLang();
  const [sort, setSort] = useState<SortKey>('popular');
  const { items, loading, error, loadMore } = useCategoryListing(Number(id), sort);
  const cart = useCart((c) => c.cart);
  const h = makeCartHandlers((variantId) => {
    for (const it of items) {
      const v = it.variants.find((x) => x.id === variantId);
      if (v) return { productId: it.id, maxQty: v.max_qty };
    }
    return undefined;
  });
  return (
    <SizeSheetHost items={items} lang={lang} onAdd={h.onAdd} onChange={h.onChange} onRemove={h.onRemove}>
      {(sz) => (
    <CategoryView items={items} lang={lang} sort={sort} loading={loading} error={error}
      qtyOf={(v) => cart.find((l) => l.variantId === v)?.qty ?? 0}
      onSort={setSort} onEnd={() => void loadMore()} onRetry={() => void loadMore()}
      onOpenProduct={(pid) => router.push(`/product/${pid}` as never)}
      onAdd={h.onAdd} onChange={h.onChange} onRemove={h.onRemove} onOpenSizes={sz.onOpenSizes} onNotify={sz.onNotify} />
      )}
    </SizeSheetHost>
  );
}
