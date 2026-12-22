import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { colors, pickName, t, type Lang } from '@sampath/shared';
import type { Item, SortKey } from '@sampath/api';
import { AppText, FONT } from '../../ui/Text';
import { EmptyState } from '../../ui/EmptyState';
import { Header, IconButton } from '../../ui/Header';
import { ProductGrid } from '../../ui/ProductGrid';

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
  const name = p.category ? pickName(p.category, p.lang) : '';
  const other = p.category ? pickName(p.category, p.lang === 'ta' ? 'en' : 'ta') : '';
  return (
    <View style={styles.screen}>
      <Header title={name} subtitle={other !== name ? other : null} onBack={p.onBack} backLabel={s.shell.back} right={<IconButton icon="search" label={s.searchHint} onPress={p.onSearch} />}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.noGrow} contentContainerStyle={styles.chips}>
          {SORTS.map((k) => {
            const on = p.sort === k;
            return (
              <Pressable key={k} accessibilityRole="button" accessibilityLabel={s.sort[k]} accessibilityState={{ selected: on }} onPress={() => p.onSort(k)}
                hitSlop={5} style={[styles.chip, on && styles.chipOn]}>
                <AppText color={on ? colors.white : colors.textChip} style={styles.chipText}>{s.sort[k]}</AppText>
              </Pressable>
            );
          })}
        </ScrollView>
      </Header>
      {p.error && p.items.length === 0
        ? <EmptyState title={s.listing.loadFailed} actionLabel={s.cartPage.retry} onAction={p.onRetry} />
        : <ProductGrid items={p.items} lang={p.lang} h={p} loading={p.loading} onEnd={p.onEnd} empty={<EmptyState title={s.listing.emptyTitle} body={s.listing.emptyBody} />} />}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.white },
  noGrow: { flexGrow: 0 },
  chips: { gap: 8, paddingHorizontal: 16, paddingTop: 2, paddingBottom: 12 },
  chip: { height: 36, paddingHorizontal: 14, borderRadius: 18, backgroundColor: colors.chipBg, justifyContent: 'center' },
  chipOn: { backgroundColor: colors.shopGreen },
  chipText: { fontFamily: FONT.bodyStrong, fontSize: 13, lineHeight: 19 },
});
