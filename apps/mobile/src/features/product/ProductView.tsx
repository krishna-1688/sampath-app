import { FlatList, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { bestValueId, colors, pickName, radii, rupees, t, tap, unitPrice, type Lang } from '@sampath/shared';
import type { Item } from '@sampath/api';
import { AppText } from '../../ui/Text';
import { Button } from '../../ui/Button';
import { Stepper } from '../../ui/Stepper';
import { Tag } from '../../ui/Tag';
import { ItemCard } from '../../ui/ItemCard';
import { itemLabels } from '../../ui/itemLabels';

export interface ProductViewProps {
  item: Item;
  lang: Lang;
  selectedId: string;
  qty: number;
  similar: Item[];
  /** "Today, 4 – 7 PM" */
  arrives: string;
  qtyOf: (variantId: string) => number;
  onSelect: (variantId: string) => void;
  onAdd: (variantId: string) => void;
  onChange: (variantId: string, qty: number) => void;
  onRemove: (variantId: string) => void;
  onOpenCart: () => void;
  onBack: () => void;
  onOpenProduct: (id: string) => void;
  onOpenSizes: (productId: string) => void;
  onNotify: (productId: string) => void;
}

const perLabel = (per: '100 g' | '100 ml' | 'piece', s: ReturnType<typeof t>['product']) =>
  per === '100 g' ? s.per100g : per === '100 ml' ? s.per100ml : s.perPiece;

export function ProductView(p: ProductViewProps) {
  const s = t(p.lang);
  const ps = s.product;
  const sel = p.item.variants.find((v) => v.id === p.selectedId) ?? p.item.variants[0];
  const best = bestValueId(p.item.variants);
  const unit = sel ? unitPrice(sel.size, sel.price) : null;
  const labels = itemLabels(p.lang);

  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.photo}>
          {p.item.image ? <Image source={{ uri: p.item.image }} style={styles.photoImg} accessibilityLabel={pickName(p.item, p.lang)} /> : null}
          <Pressable accessibilityRole="button" accessibilityLabel={ps.back} onPress={p.onBack} style={styles.back}>
            <AppText variant="title">‹</AppText>
          </Pressable>
        </View>

        <View style={styles.pad}>
          <AppText variant="small" color={colors.shopGreen}>{ps.arrives} {p.arrives}</AppText>
          <AppText variant="title" accessibilityRole="header">{pickName(p.item, p.lang)}</AppText>
          {sel ? (
            <>
              <View style={styles.priceRow}>
                <AppText variant="price" style={styles.big}>{rupees(sel.price)}</AppText>
                {sel.mrp > sel.price ? <AppText variant="small" color={colors.textMuted}>{ps.mrp} {rupees(sel.mrp)}</AppText> : null}
                {sel.off_pct > 0 ? <Tag variant="offer" label={labelOff(s.item.off, sel.off_pct)} /> : null}
              </View>
              <AppText variant="caption" color={colors.textMuted}>
                {ps.includesTax}{unit ? ` · ${rupees(unit.amount)} ${perLabel(unit.per, ps)}` : ''}
              </AppText>
              {!sel.available ? <AppText variant="bodyStrong" color={colors.kumkum}>{ps.soldOut}</AppText> : null}
            </>
          ) : null}
        </View>

        <View style={styles.pad}>
          <AppText variant="section" accessibilityRole="header">{ps.chooseSize}</AppText>
          <View style={styles.sizes}>
            {p.item.variants.map((v) => {
              const u = unitPrice(v.size, v.price);
              const on = v.id === sel?.id;
              return (
                <Pressable
                  key={v.id}
                  accessibilityRole="button"
                  accessibilityLabel={`${v.size} ${rupees(v.price)}`}
                  accessibilityState={{ selected: on }}
                  onPress={() => p.onSelect(v.id)}
                  style={[styles.size, on ? styles.sizeOn : styles.sizeOff, !v.available && styles.dim]}
                >
                  {best === v.id ? <Tag variant="bestValue" label={ps.bestValue} /> : null}
                  <AppText variant="bodyStrong">{v.size}</AppText>
                  <AppText variant="price">{rupees(v.price)}</AppText>
                  {u ? <AppText variant="caption" color={colors.textMuted}>{rupees(u.amount)} / {u.per}</AppText> : null}
                  {!v.available ? <AppText variant="caption" color={colors.kumkum}>{ps.soldOut}</AppText> : null}
                </Pressable>
              );
            })}
          </View>
        </View>

        <View style={[styles.pad, styles.info]}>
          <AppText variant="bodyStrong">{ps.payDoor}</AppText>
          <AppText variant="small" color={colors.textMuted}>{ps.payDoorHint}</AppText>
          <AppText variant="bodyStrong" style={styles.gapTop}>{ps.ownShelf}</AppText>
          <AppText variant="small" color={colors.textMuted}>{ps.ownShelfHint}</AppText>
        </View>

        {p.similar.length > 0 ? (
          <View style={styles.pad}>
            <AppText variant="section" accessibilityRole="header">{ps.similar}</AppText>
            <FlatList
              horizontal
              showsHorizontalScrollIndicator={false}
              data={p.similar}
              keyExtractor={(i) => i.id}
              ItemSeparatorComponent={() => <View style={styles.sep} />}
              renderItem={({ item }) => (
                <View style={styles.cardBox}>
                  <ItemCard item={item} lang={p.lang} qty={p.qtyOf(item.suggested_variant_id ?? item.variants[0]?.id ?? '')} labels={labels}
                    onPress={p.onOpenProduct} onAdd={p.onAdd} onChange={p.onChange} onRemove={p.onRemove} onOpenSizes={p.onOpenSizes} onNotify={p.onNotify} />
                </View>
              )}
            />
          </View>
        ) : null}
      </ScrollView>

      {sel ? (
        <View style={styles.bar}>
          <View style={styles.barPrice}>
            <AppText variant="caption" color={colors.textMuted}>{sel.size}</AppText>
            <AppText variant="price" style={styles.big}>{rupees(sel.price)}</AppText>
          </View>
          {p.qty > 0 ? (
            <>
              <Stepper value={p.qty} max={sel.max_qty} onChange={(n) => p.onChange(sel.id, n)} onRemove={() => p.onRemove(sel.id)} labels={labels.stepper} />
              <Button label={ps.goToCart} onPress={p.onOpenCart} style={styles.cartBtn} />
            </>
          ) : sel.available ? (
            <Button label={s.add} onPress={() => p.onAdd(sel.id)} style={styles.cartBtn} />
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const labelOff = (template: string, n: number) => template.replace('{n}', String(n));

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.page },
  content: { paddingBottom: 110, gap: 12 },
  photo: { height: 280, backgroundColor: colors.chipBg },
  photoImg: { width: '100%', height: '100%' },
  back: { position: 'absolute', top: 8, left: 8, width: tap.min, height: tap.min, borderRadius: radii.chip, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center' },
  pad: { paddingHorizontal: 16, gap: 4 },
  priceRow: { flexDirection: 'row', alignItems: 'baseline', gap: 8, marginTop: 6 },
  big: { fontSize: 26 },
  sizes: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 },
  size: { width: '31%', minHeight: tap.min, borderRadius: radii.image, padding: 10, gap: 2 },
  sizeOn: { borderWidth: 2, borderColor: colors.shopGreen, backgroundColor: colors.shopGreenTint },
  sizeOff: { borderWidth: 1, borderColor: colors.chipBorder, backgroundColor: colors.white },
  dim: { opacity: 0.6 },
  info: { backgroundColor: colors.white, marginHorizontal: 16, borderRadius: radii.card, paddingVertical: 12 },
  gapTop: { marginTop: 10 },
  sep: { width: 8 },
  cardBox: { width: 156 },
  bar: { position: 'absolute', left: 0, right: 0, bottom: 0, flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, paddingBottom: 20, backgroundColor: colors.white, borderTopWidth: 1, borderTopColor: colors.border },
  barPrice: { gap: 0 },
  cartBtn: { flex: 1 },
});
