import type { ReactElement } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { Item } from '@sampath/api';
import { colors, type Lang } from '@sampath/shared';
import { ItemCard } from './ItemCard';
import { itemLabels } from './itemLabels';
import { cardQty } from './cardQty';
import { CART_BAR_ROOM } from './BottomBar';
import { GridSkeleton } from './Skeleton';

export interface CardHandlers {
  qtyOf: (variantId: string) => number;
  onOpenProduct: (id: string) => void;
  onAdd: (variantId: string) => void;
  onChange: (variantId: string, qty: number) => void;
  onRemove: (variantId: string) => void;
  onOpenSizes: (productId: string) => void;
  onNotify: (productId: string) => void;
}

/** A product card wired to the cart; used by the grid and by the sideways rails. */
export function ProductCard({ item, lang, h }: { item: Item; lang: Lang; h: CardHandlers }) {
  return (
    <ItemCard item={item} lang={lang} qty={cardQty(item, h.qtyOf)} labels={itemLabels(lang)}
      onPress={h.onOpenProduct} onAdd={h.onAdd} onChange={h.onChange} onRemove={h.onRemove} onOpenSizes={h.onOpenSizes} onNotify={h.onNotify} />
  );
}

/** Two columns of products with room for the floating cart bar. */
export function ProductGrid({ items, lang, h, header, empty, onEnd, loading = false }: { items: Item[]; lang: Lang; h: CardHandlers; header?: ReactElement; empty?: ReactElement; onEnd?: () => void; loading?: boolean }) {
  const insets = useSafeAreaInsets();
  return (
    <FlatList
      style={styles.list}
      contentContainerStyle={[styles.content, { paddingBottom: CART_BAR_ROOM + insets.bottom }]}
      numColumns={2}
      // Smoothness on 3 GB phones: a small first render, small batches, a short window kept in memory.
      initialNumToRender={6}
      maxToRenderPerBatch={6}
      windowSize={7}
      removeClippedSubviews
      showsVerticalScrollIndicator={false}
      columnWrapperStyle={styles.col}
      data={items}
      keyExtractor={(i) => i.id}
      ListHeaderComponent={header}
      ListEmptyComponent={loading ? <GridSkeleton /> : empty}
      ListFooterComponent={loading && items.length > 0 ? <View style={styles.more}><GridSkeleton cards={2} /></View> : undefined}
      onEndReached={onEnd}
      onEndReachedThreshold={0.5}
      renderItem={({ item }) => <View style={styles.cell}><ProductCard item={item} lang={lang} h={h} /></View>}
    />
  );
}

const styles = StyleSheet.create({
  list: { flex: 1, backgroundColor: colors.white },
  content: { paddingHorizontal: 16, paddingTop: 14 },
  col: { gap: 14 },
  // Half the row even when the last row holds one card.
  cell: { flex: 1, maxWidth: '50%', marginBottom: 20 },
  more: { paddingTop: 4 },
});
