import { FlatList, Pressable, StyleSheet, View } from 'react-native';
import { colors, radii, t, tap, type Lang } from '@sampath/shared';
import type { Item, SortKey } from '@sampath/api';
import { AppText } from '../../ui/Text';
import { EmptyState } from '../../ui/EmptyState';
import { ItemCard } from '../../ui/ItemCard';
import { itemLabels } from '../../ui/itemLabels';

const SORTS: SortKey[] = ['popular', 'price_low', 'price_high', 'discount', 'new'];

export interface CategoryViewProps {
  items: Item[];
  lang: Lang;
  sort: SortKey;
  loading: boolean;
  error: boolean;
  qtyOf: (variantId: string) => number;
  onSort: (s: SortKey) => void;
  onEnd: () => void;
  onRetry: () => void;
  onOpenProduct: (id: string) => void;
  onAdd: (variantId: string) => void;
  onChange: (variantId: string, qty: number) => void;
  onRemove: (variantId: string) => void;
  onOpenSizes: (productId: string) => void;
  onNotify: (productId: string) => void;
}

export function CategoryView(p: CategoryViewProps) {
  const s = t(p.lang);
  const labels = itemLabels(p.lang);
  const header = (
    <View style={styles.chips}>
      {SORTS.map((k) => (
        <Pressable key={k} accessibilityRole="button" accessibilityLabel={s.sort[k]} accessibilityState={{ selected: p.sort === k }} onPress={() => p.onSort(k)}
          style={[styles.chip, p.sort === k ? styles.chipOn : styles.chipOff]}>
          <AppText variant="small" color={p.sort === k ? colors.white : colors.textChip}>{s.sort[k]}</AppText>
        </Pressable>
      ))}
    </View>
  );
  if (p.error && p.items.length === 0) {
    return <EmptyState title={s.listing.loadFailed} actionLabel={s.cartPage.retry} onAction={p.onRetry} />;
  }
  return (
    <FlatList
      style={styles.screen}
      contentContainerStyle={styles.content}
      numColumns={2}
      columnWrapperStyle={styles.col}
      data={p.items}
      keyExtractor={(i) => i.id}
      ListHeaderComponent={header}
      ListEmptyComponent={p.loading ? undefined : <EmptyState title={s.listing.emptyTitle} body={s.listing.emptyBody} />}
      onEndReached={p.onEnd}
      onEndReachedThreshold={0.5}
      renderItem={({ item }) => (
        <View style={styles.cell}>
          <ItemCard item={item} lang={p.lang} qty={p.qtyOf(item.suggested_variant_id ?? item.variants[0]?.id ?? '')} labels={labels}
            onPress={p.onOpenProduct} onAdd={p.onAdd} onChange={p.onChange} onRemove={p.onRemove} onOpenSizes={p.onOpenSizes} onNotify={p.onNotify} />
        </View>
      )}
    />
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.page },
  content: { padding: 8, paddingBottom: 96 },
  col: { gap: 8 },
  cell: { flex: 1, marginBottom: 8 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingBottom: 8 },
  chip: { minHeight: tap.min, paddingHorizontal: 14, borderRadius: radii.chip, justifyContent: 'center' },
  chipOn: { backgroundColor: colors.shopGreen },
  chipOff: { backgroundColor: colors.chipBg, borderWidth: 1, borderColor: colors.chipBorder },
});
