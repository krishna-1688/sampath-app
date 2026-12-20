import { FlatList, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { colors, pickName, pickTitle, radii, t, tap, type Lang } from '@sampath/shared';
import type { HomeSection } from '@sampath/api';
import { AppText } from '../../ui/Text';
import { ItemCard } from '../../ui/ItemCard';
import { itemLabels } from '../../ui/itemLabels';

export interface HomeViewProps {
  sections: HomeSection[];
  lang: Lang;
  signedIn: boolean;
  offline: boolean;
  qtyOf: (variantId: string) => number;
  onOpenCategory: (id: number) => void;
  onOpenProduct: (id: string) => void;
  onSearch: () => void;
  onSendList: () => void;
  onAdd: (variantId: string) => void;
  onChange: (variantId: string, qty: number) => void;
  onRemove: (variantId: string) => void;
  onOpenSizes: (productId: string) => void;
  onNotify: (productId: string) => void;
}

const hasItems = (s: HomeSection) => s.items.length > 0;

/** The server decides which sections exist and their order (home_feed); this only draws each kind. */
export function HomeView(p: HomeViewProps) {
  const s = t(p.lang);
  const labels = itemLabels(p.lang);
  // Buy again is personal: never shown signed out. Empty sections are not drawn.
  const visible = p.sections.filter((x) => hasItems(x) && (x.kind !== 'buy_again' || p.signedIn) && x.kind !== 'kit_rail');

  const draw = (sec: HomeSection) => {
    const title = pickTitle(sec, p.lang);
    if (sec.kind === 'banner_carousel') {
      return (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.gap}>
          {sec.items.map((b, i) => (
            <View key={i} style={styles.banner}>
              <AppText variant="title" color={colors.white}>{pickTitle(b, p.lang)}</AppText>
            </View>
          ))}
        </ScrollView>
      );
    }
    if (sec.kind === 'category_grid') {
      return (
        <View>
          <AppText variant="section" accessibilityRole="header">{title}</AppText>
          <View style={styles.grid}>
            {sec.items.map((c) => (
              <Pressable key={c.id} accessibilityRole="button" accessibilityLabel={pickName(c, p.lang)} onPress={() => p.onOpenCategory(c.id)} style={styles.cat}>
                <AppText variant="small" style={styles.catName}>{pickName(c, p.lang)}</AppText>
              </Pressable>
            ))}
          </View>
        </View>
      );
    }
    if (sec.kind === 'list_photo_cta' || sec.kind === 'kit_rail') return null;
    return (
      <View>
        <AppText variant="section" accessibilityRole="header">{title}</AppText>
        <FlatList
          horizontal
          showsHorizontalScrollIndicator={false}
          data={sec.items}
          keyExtractor={(i) => String((i as { id: string | number }).id)}
          ItemSeparatorComponent={() => <View style={styles.sep} />}
          renderItem={({ item }) => (
            <View style={styles.cardBox}>
              <ItemCard
                item={item}
                lang={p.lang}
                qty={p.qtyOf(item.suggested_variant_id ?? item.variants[0]?.id ?? '')}
                labels={labels}
                onPress={p.onOpenProduct}
                onAdd={p.onAdd}
                onChange={p.onChange}
                onRemove={p.onRemove}
                onOpenSizes={p.onOpenSizes}
                onNotify={p.onNotify}
              />
            </View>
          )}
        />
      </View>
    );
  };

  return (
    <FlatList
      style={styles.screen}
      contentContainerStyle={styles.content}
      data={visible}
      keyExtractor={(x) => String(x.id)}
      ListHeaderComponent={
        <View style={styles.gap2}>
          {p.offline ? <AppText variant="small" color={colors.textMuted}>{s.homePage.offline}</AppText> : null}
          <Pressable accessibilityRole="search" accessibilityLabel={s.searchHint} onPress={p.onSearch} style={styles.search}>
            <AppText variant="body" color={colors.textMuted}>{s.searchHint}</AppText>
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel={s.homePage.listCta} onPress={p.onSendList} style={styles.listCta}>
            <AppText variant="bodyStrong" color={colors.festivalBrown}>{s.homePage.listCta}</AppText>
          </Pressable>
        </View>
      }
      renderItem={({ item }) => draw(item)}
      ItemSeparatorComponent={() => <View style={styles.sectionGap} />}
    />
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.page },
  content: { padding: 12, paddingBottom: 96 },
  gap: { gap: 12 },
  gap2: { gap: 10, marginBottom: 14 },
  sep: { width: 8 },
  sectionGap: { height: 18 },
  search: { minHeight: tap.min, justifyContent: 'center', backgroundColor: colors.white, borderRadius: radii.button, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 14 },
  listCta: { minHeight: tap.min, justifyContent: 'center', backgroundColor: colors.turmeric, borderRadius: radii.card, padding: 12 },
  banner: { width: 300, height: 128, justifyContent: 'flex-end', padding: 16, borderRadius: radii.card, backgroundColor: colors.kumkum },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 },
  cat: { width: '31%', minHeight: 72, alignItems: 'center', justifyContent: 'center', borderRadius: radii.image, backgroundColor: colors.shopGreenTint, padding: 6 },
  catName: { textAlign: 'center' },
  cardBox: { width: 156 },
});
