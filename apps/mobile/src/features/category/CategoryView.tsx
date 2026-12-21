import { FlatList, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { colors, pickName, t, tags, tap, type Lang } from '@sampath/shared';
import type { Item, SortKey } from '@sampath/api';
import { AppText, FONT } from '../../ui/Text';
import { Icon } from '../../ui/Icon';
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
  /** Null until the name is known (it comes from the cached home feed). */
  category: { name_ta: string; name_en: string } | null;
  onBack: () => void;
  onSearch: () => void;
}

export function CategoryView(p: CategoryViewProps) {
  const s = t(p.lang);
  const labels = itemLabels(p.lang);
  const name = p.category ? pickName(p.category, p.lang) : '';
  const other = p.category ? pickName(p.category, p.lang === 'ta' ? 'en' : 'ta') : '';
  // Design 9 top bar: back, the category in both languages, search.
  const top = (
    <View style={styles.top}>
      <Pressable accessibilityRole="button" accessibilityLabel={s.shell.back} onPress={p.onBack} style={styles.iconBtn}>
        <Icon name="back" size={22} strokeWidth={2.2} />
      </Pressable>
      <View style={styles.titles}>
        <AppText accessibilityRole="header" style={styles.title} numberOfLines={1}>{name}</AppText>
        {other && other !== name ? <AppText style={styles.sub} numberOfLines={1}>{other}</AppText> : null}
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel={s.searchHint} onPress={p.onSearch} style={styles.iconBtn}>
        <Icon name="search" size={22} />
      </Pressable>
    </View>
  );
  const header = (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
      {SORTS.map((k) => {
        const on = p.sort === k;
        return (
          <Pressable key={k} accessibilityRole="button" accessibilityLabel={s.sort[k]} accessibilityState={{ selected: on }} onPress={() => p.onSort(k)}
            hitSlop={4} style={[styles.chip, on && styles.chipOn]}>
            <AppText style={[styles.chipText, on && styles.chipTextOn]}>{s.sort[k]}</AppText>
          </Pressable>
        );
      })}
    </ScrollView>
  );
  if (p.error && p.items.length === 0) {
    return (
      <View style={styles.screen}>
        {top}
        <EmptyState title={s.listing.loadFailed} actionLabel={s.cartPage.retry} onAction={p.onRetry} />
      </View>
    );
  }
  return (
    <View style={styles.screen}>
    {top}
    <FlatList
      style={styles.screen}
      contentContainerStyle={styles.content}
      numColumns={2}
      // Smoothness on 3 GB phones: a small first render, small batches, a short window kept in memory.
      initialNumToRender={6}
      maxToRenderPerBatch={6}
      windowSize={7}
      removeClippedSubviews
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
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.white },
  top: { height: 56, flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 4, borderBottomWidth: 1, borderBottomColor: colors.divider },
  iconBtn: { width: tap.min, height: tap.min, alignItems: 'center', justifyContent: 'center' },
  titles: { flex: 1 },
  title: { fontFamily: FONT.title, fontSize: 18, lineHeight: 21 },
  sub: { fontSize: 12, lineHeight: 15, color: colors.textMuted },
  content: { paddingHorizontal: 8, paddingBottom: 120 },
  col: { gap: 8 },
  cell: { flex: 1, marginBottom: 8 },
  chips: { gap: 6, paddingVertical: 10 },
  chip: { height: 36, paddingHorizontal: 12, borderRadius: 18, borderWidth: 1, borderColor: colors.chipBorder, backgroundColor: colors.white, justifyContent: 'center' },
  chipOn: { backgroundColor: tags.free.bg, borderColor: colors.shopGreen },
  chipText: { fontSize: 13, lineHeight: 17, fontWeight: '600', color: colors.text },
  chipTextOn: { color: colors.shopGreen },
});
