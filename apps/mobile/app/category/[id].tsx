import { useState } from 'react';
import { goBack } from '../../src/ui/goBack';
import { router, useLocalSearchParams } from 'expo-router';
import type { SortKey } from '@sampath/api';
import { colors } from '@sampath/shared';
import { Screen } from '../../src/ui/Screen';
import { ShellCartBar } from '../../src/ui/TabShell';
import { useHomeFeed } from '../../src/features/home/useHomeFeed';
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
  // The name comes from the cached home feed (same cache as Home and Categories); no extra request.
  const feed = useHomeFeed();
  const grid = (feed.data ?? []).find((x) => x.kind === 'category_grid');
  const category = grid?.kind === 'category_grid' ? grid.items.find((c) => c.id === Number(id)) ?? null : null;
  const h = makeCartHandlers((variantId) => {
    for (const it of items) {
      const v = it.variants.find((x) => x.id === variantId);
      if (v) return { productId: it.id, maxQty: v.max_qty };
    }
    return undefined;
  });
  return (
    <Screen background={colors.white}>
    <SizeSheetHost items={items} lang={lang} onAdd={h.onAdd} onChange={h.onChange} onRemove={h.onRemove}>
      {(sz) => (
    <CategoryView items={items} lang={lang} sort={sort} loading={loading} error={error}
      qtyOf={(v) => cart.find((l) => l.variantId === v)?.qty ?? 0}
      onSort={setSort} onEnd={() => void loadMore()} onRetry={() => void loadMore()}
      onOpenProduct={(pid) => router.push(`/product/${pid}` as never)}
      onAdd={h.onAdd} onChange={h.onChange} onRemove={h.onRemove} onOpenSizes={sz.onOpenSizes} onNotify={sz.onNotify}
      category={category} onBack={() => goBack()} onSearch={() => router.push('/search' as never)} />
      )}
    </SizeSheetHost>
    <ShellCartBar />
    </Screen>
  );
}
