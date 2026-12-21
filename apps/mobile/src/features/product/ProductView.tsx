import { useState } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { bestValueId, colors, pickName, radii, rupees, t, tags, tap, unitPrice, type Lang } from '@sampath/shared';
import type { Item } from '@sampath/api';
import { AppText, FONT } from '../../ui/Text';
import { Button } from '../../ui/Button';
import { Icon, type IconName } from '../../ui/Icon';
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
  onSearch?: () => void;
  onShare?: () => void;
  onOpenCategory?: (id: number) => void;
  /** Category name for the About card link; null while unknown. */
  categoryName?: string | null;
}

const perLabel = (per: '100 g' | '100 ml' | 'piece', s: ReturnType<typeof t>['product']) =>
  per === '100 g' ? s.per100g : per === '100 ml' ? s.per100ml : s.perPiece;

function RoundButton({ icon, label, onPress }: { icon: IconName; label: string; onPress?: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={styles.round}>
      <Icon name={icon} size={20} strokeWidth={2.2} />
    </Pressable>
  );
}

// Product page (design 12). Keep / best-before / returns rows wait for that data (OQ-53).
export function ProductView(p: ProductViewProps) {
  const s = t(p.lang);
  const ps = s.product;
  const insets = useSafeAreaInsets();
  const [photo, setPhoto] = useState(0);
  const sel = p.item.variants.find((v) => v.id === p.selectedId) ?? p.item.variants[0];
  const best = bestValueId(p.item.variants);
  const unit = sel ? unitPrice(sel.size, sel.price) : null;
  const labels = itemLabels(p.lang);
  const photos = p.item.images && p.item.images.length > 0 ? p.item.images : p.item.image ? [p.item.image] : [];
  const shown = photos[photo] ?? photos[0];
  const name = pickName(p.item, p.lang);
  const other = pickName(p.item, p.lang === 'ta' ? 'en' : 'ta');

  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={[styles.photo, { paddingTop: insets.top }]}>
          {shown ? <Image source={{ uri: shown }} style={StyleSheet.absoluteFill} contentFit="contain" accessibilityLabel={name} /> : null}
          <View style={[styles.topBtns, { top: insets.top + 8 }]}>
            <RoundButton icon="back" label={ps.back} onPress={p.onBack} />
            <View style={styles.flex} />
            <RoundButton icon="search" label={s.searchHint} onPress={p.onSearch} />
            <RoundButton icon="share" label={ps.share} onPress={p.onShare} />
          </View>
        </View>

        <View style={styles.white}>
          {photos.length > 1 ? (
            <View style={styles.thumbs}>
              {photos.map((u, i) => (
                <Pressable key={u} accessibilityRole="button" accessibilityLabel={`${i + 1}`} onPress={() => setPhoto(i)} style={[styles.thumb, i === photo && styles.thumbOn]}>
                  <Image source={{ uri: u }} style={StyleSheet.absoluteFill} contentFit="cover" />
                </Pressable>
              ))}
              <AppText style={styles.photoCount}>{ps.photoCount.replace('{size}', sel?.size ?? '').replace('{i}', String(photo + 1)).replace('{n}', String(photos.length))}</AppText>
            </View>
          ) : null}

          <View style={styles.pad}>
            <View style={styles.arrives}>
              <Icon name="clock" size={16} color={colors.shopGreen} />
              <AppText style={styles.arrivesText}>{ps.arrives} {p.arrives}</AppText>
            </View>
            <AppText accessibilityRole="header" style={styles.name}>{name}</AppText>
            <AppText style={styles.other}>{sel ? `${other} · ${sel.size}` : other}</AppText>
            {sel ? (
              <>
                <View style={styles.priceRow}>
                  <AppText style={styles.big}>{rupees(sel.price)}</AppText>
                  {sel.mrp > sel.price ? <AppText style={styles.mrp}>{ps.mrp} <AppText style={styles.strike}>{rupees(sel.mrp)}</AppText></AppText> : null}
                  {sel.off_pct > 0 ? <View style={styles.offTag}><AppText style={styles.offText}>{labelOff(s.item.off, sel.off_pct)}</AppText></View> : null}
                </View>
                <AppText style={styles.tax}>
                  {ps.includesTax}{unit ? ` · ${rupees(unit.amount)} ${perLabel(unit.per, ps)}` : ''}
                </AppText>
                {!sel.available ? <AppText variant="bodyStrong" color={colors.kumkum}>{ps.soldOut}</AppText> : null}
              </>
            ) : null}
          </View>

          <View style={styles.pad}>
            <AppText accessibilityRole="header" style={styles.sec}>{ps.chooseSize}</AppText>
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
                    {best === v.id ? <View style={styles.bestTag}><Tag variant="bestValue" label={ps.bestValue} /></View> : null}
                    <View style={styles.sizePic}>{p.item.image ? <Image source={{ uri: p.item.image }} style={StyleSheet.absoluteFill} contentFit="contain" /> : null}</View>
                    <AppText style={[styles.sizeName, on && styles.green]}>{v.size}</AppText>
                    <AppText style={[styles.sizePrice, on && styles.green]}>{rupees(v.price)}</AppText>
                    {u ? <AppText style={styles.unit}>{rupees(u.amount)} / {u.per}</AppText> : null}
                    {!v.available ? <AppText variant="caption" color={colors.kumkum}>{ps.soldOut}</AppText> : null}
                  </Pressable>
                );
              })}
            </View>
          </View>
        </View>

        <View style={styles.card}>
          <View style={styles.infoRow}>
            <View style={[styles.infoIcon, { backgroundColor: tags.free.bg }]}><Icon name="card" size={20} color={colors.shopGreen} /></View>
            <View style={styles.flex}>
              <AppText style={styles.infoTitle}>{ps.payDoor}</AppText>
              <AppText style={styles.infoSub}>{ps.payDoorHint}</AppText>
            </View>
          </View>
          <View style={styles.divider} />
          <View style={styles.infoRow}>
            <View style={[styles.infoIcon, { backgroundColor: colors.cream }]}><Icon name="store" size={20} color={colors.creamInk} /></View>
            <View style={styles.flex}>
              <AppText style={styles.infoTitle}>{ps.ownShelf}</AppText>
              <AppText style={styles.infoSub}>{ps.ownShelfHint}</AppText>
            </View>
          </View>
        </View>

        <View style={styles.card}>
          <AppText accessibilityRole="header" style={styles.sec}>{ps.about}</AppText>
          {p.item.description ? <AppText style={styles.desc}>{p.item.description}</AppText> : null}
          {sel ? (
            <View style={styles.factRow}>
              <AppText style={styles.factKey}>{ps.pack}</AppText>
              <AppText style={styles.factVal}>{sel.size}</AppText>
            </View>
          ) : null}
          {p.categoryName ? (
            <View style={styles.factRow}>
              <AppText style={styles.factKey}>{ps.category}</AppText>
              <Pressable accessibilityRole="link" accessibilityLabel={p.categoryName} onPress={() => p.onOpenCategory?.(p.item.category_id)} style={styles.flex}>
                <AppText style={styles.link}>{p.categoryName}</AppText>
              </Pressable>
            </View>
          ) : null}
        </View>

        {p.similar.length > 0 ? (
          <View style={styles.similar}>
            <AppText accessibilityRole="header" style={[styles.sec, styles.padH]}>{ps.similar}</AppText>
            <FlatList
              horizontal
              showsHorizontalScrollIndicator={false}
              data={p.similar}
              keyExtractor={(i) => i.id}
              contentContainerStyle={styles.padH}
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
        <View style={[styles.bar, { paddingBottom: 12 + insets.bottom }]}>
          <View>
            <AppText style={styles.barSize}>{sel.size}</AppText>
            <View style={styles.barPriceRow}>
              <AppText style={styles.barPrice}>{rupees(sel.price)}</AppText>
            </View>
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
  flex: { flex: 1 },
  content: { paddingBottom: 120, gap: 12 },
  photo: { height: 360, backgroundColor: colors.iconBg },
  topBtns: { position: 'absolute', left: 8, right: 8, flexDirection: 'row', gap: 8 },
  round: { width: tap.min, height: tap.min, borderRadius: 22, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center', elevation: 2 },
  white: { backgroundColor: colors.white, paddingBottom: 16, gap: 14, marginTop: -12 },
  thumbs: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, paddingTop: 12 },
  thumb: { width: 56, height: 56, borderRadius: 12, overflow: 'hidden', backgroundColor: colors.iconBg, borderWidth: 1, borderColor: colors.border },
  thumbOn: { borderWidth: 2, borderColor: colors.shopGreen },
  photoCount: { flex: 1, textAlign: 'right', fontSize: 12, lineHeight: 16, color: colors.textMuted },
  pad: { paddingHorizontal: 16, gap: 4, paddingTop: 12 },
  padH: { paddingHorizontal: 16 },
  arrives: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  arrivesText: { fontFamily: FONT.title, fontSize: 13, lineHeight: 18, color: colors.shopGreen },
  name: { fontFamily: FONT.title, fontSize: 24, lineHeight: 29 },
  other: { fontSize: 15, lineHeight: 20, color: colors.textMuted },
  priceRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 10 },
  big: { fontFamily: FONT.title, fontSize: 28, lineHeight: 32 },
  mrp: { fontSize: 13, lineHeight: 18, color: colors.textMuted },
  strike: { textDecorationLine: 'line-through' },
  offTag: { backgroundColor: tags.full.bg, borderRadius: radii.tag, paddingHorizontal: 7, paddingVertical: 2 },
  offText: { fontFamily: FONT.title, fontSize: 12, lineHeight: 16, color: tags.full.fg },
  tax: { fontSize: 12, lineHeight: 16, color: colors.textMuted, marginTop: 4 },
  sec: { fontFamily: FONT.title, fontSize: 18, lineHeight: 22 },
  sizes: { flexDirection: 'row', gap: 8, marginTop: 8 },
  size: { flex: 1, maxWidth: '33%', borderRadius: 14, padding: 8, gap: 2 },
  sizeOn: { borderWidth: 2, borderColor: colors.shopGreen, backgroundColor: colors.shopGreenTint },
  sizeOff: { borderWidth: 1, borderColor: colors.chipBorder, backgroundColor: colors.white },
  bestTag: { position: 'absolute', top: -10, right: 6, left: 6, alignItems: 'flex-end', zIndex: 1 },
  sizePic: { aspectRatio: 1, borderRadius: 10, overflow: 'hidden', backgroundColor: colors.iconBg, marginBottom: 8 },
  sizeName: { fontSize: 13, lineHeight: 17, fontWeight: '700' },
  sizePrice: { fontFamily: FONT.title, fontSize: 16, lineHeight: 20 },
  green: { color: colors.shopGreen },
  unit: { fontSize: 11, lineHeight: 14, color: colors.textMuted },
  dim: { opacity: 0.6 },
  card: { backgroundColor: colors.white, marginHorizontal: 16, borderRadius: radii.card, padding: 14, gap: 10 },
  infoRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  infoIcon: { width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  infoTitle: { fontSize: 14, lineHeight: 18, fontWeight: '700' },
  infoSub: { fontSize: 12, lineHeight: 16, color: colors.textMuted },
  divider: { height: 1, backgroundColor: colors.divider },
  desc: { fontSize: 14, lineHeight: 21, color: colors.textChip },
  factRow: { flexDirection: 'row', gap: 12 },
  factKey: { width: 96, fontSize: 13, lineHeight: 19, color: colors.textMuted },
  factVal: { flex: 1, fontSize: 13, lineHeight: 19, fontWeight: '600' },
  link: { fontSize: 13, lineHeight: 19, fontWeight: '600', color: colors.shopGreen, textDecorationLine: 'underline' },
  similar: { gap: 10 },
  sep: { width: 10 },
  cardBox: { width: 148 },
  bar: { position: 'absolute', left: 0, right: 0, bottom: 0, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingTop: 12, backgroundColor: colors.white, borderTopWidth: 1, borderTopColor: colors.border },
  barSize: { fontSize: 12, lineHeight: 16, color: colors.textMuted },
  barPriceRow: { flexDirection: 'row', alignItems: 'baseline', gap: 4 },
  barPrice: { fontFamily: FONT.title, fontSize: 20, lineHeight: 24 },
  cartBtn: { flex: 1 },
});
