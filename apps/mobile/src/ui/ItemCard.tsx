import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { colors, pickName, radii, rupees, tap, type Lang } from '@sampath/shared';
import type { Item } from '@sampath/api';
import { AppText } from './Text';
import { Stepper, type StepperLabels } from './Stepper';
import { Tag } from './Tag';
import { pressScale, tapHaptic, useReducedMotion } from './press';

export interface ItemCardLabels {
  add: string;
  notify: string;
  unavailable: string;
  off: (pct: number) => string;
  sizes: string;
  stepper: StepperLabels;
}

export interface ItemCardProps {
  item: Item;
  lang: Lang;
  /** Quantity of the shown variant already in the cart. */
  qty: number;
  /** Which variant to show; defaults to the suggested one, else the first available. */
  variantId?: string;
  labels: ItemCardLabels;
  onPress: (productId: string) => void;
  onAdd: (variantId: string) => void;
  onChange: (variantId: string, qty: number) => void;
  onRemove: (variantId: string) => void;
  onOpenSizes: (productId: string) => void;
  onNotify: (productId: string) => void;
}

function ItemCardBase(p: ItemCardProps) {
  const { item, lang, qty, labels } = p;
  const reduced = useReducedMotion();
  const v =
    item.variants.find((x) => x.id === (p.variantId ?? item.suggested_variant_id)) ??
    item.variants.find((x) => x.available) ??
    item.variants[0];
  if (!v) return null;
  const soldOut = !item.available || !v.available;
  const many = item.variants.length > 1;
  const discounted = v.price < v.mrp;
  const secondary = lang === 'ta' ? item.name_en : item.name_ta;

  return (
    <View testID="card" style={[styles.card, soldOut && styles.soldOut]}>
      <View style={styles.photoWrap}>
        <Pressable accessible={false} onPress={() => p.onPress(item.id)} style={styles.photo}>
          {item.image ? <Image source={{ uri: item.image }} style={styles.img} contentFit="cover" cachePolicy="disk" /> : null}
        </Pressable>
        <View style={styles.action}>
          {soldOut ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={labels.notify}
              onPress={() => p.onNotify(item.id)}
              style={[styles.add, styles.notify]}
            >
              <AppText variant="price" color={colors.textMuted} style={styles.addText} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>
                {labels.notify}
              </AppText>
            </Pressable>
          ) : qty > 0 && !many ? (
            <Stepper
              value={qty}
              max={v.max_qty}
              labels={labels.stepper}
              onChange={(n) => p.onChange(v.id, n)}
              onRemove={() => p.onRemove(v.id)}
            />
          ) : (
            <Pressable
              testID="add"
              accessibilityRole="button"
              accessibilityLabel={many ? labels.sizes : labels.add}
              onPress={() => {
                tapHaptic();
                if (many) p.onOpenSizes(item.id);
                else p.onAdd(v.id);
              }}
              style={(s) => [styles.add, pressScale(reduced, s)]}
            >
              <AppText variant="price" color={colors.shopGreen} style={styles.addText}>
                {labels.add}
              </AppText>
            </Pressable>
          )}
        </View>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={pickName(item, lang)}
        onPress={() => p.onPress(item.id)}
        style={(s) => pressScale(reduced, s)}
      >
        <AppText variant="small" color={colors.textChip} style={styles.size} testID="size">
          {many ? `${v.size} ▾` : v.size}
        </AppText>
        <AppText variant="bodyStrong" numberOfLines={2} style={styles.name}>
          {pickName(item, lang)}
        </AppText>
        {secondary ? (
          <AppText variant="caption" color={colors.textMuted} numberOfLines={1}>
            {secondary}
          </AppText>
        ) : null}
      </Pressable>

      <View style={styles.priceRow}>
        <AppText variant="price">{rupees(v.price)}</AppText>
        {discounted ? (
          <AppText variant="caption" color={colors.textMuted} style={styles.mrp}>
            {rupees(v.mrp)}
          </AppText>
        ) : null}
      </View>

      {discounted && v.off_pct > 0 ? (
        <View style={styles.offWrap}>
          <Tag testID="off" variant="offer" label={labels.off(v.off_pct)} />
        </View>
      ) : null}

    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.white, borderRadius: radii.card, padding: 8, paddingBottom: 10, gap: 2, borderWidth: 1, borderColor: colors.divider },
  soldOut: { opacity: 0.55 },
  photoWrap: { marginBottom: 6 },
  photo: { aspectRatio: 1, borderRadius: radii.image, backgroundColor: colors.tileBg, overflow: 'hidden' },
  img: { width: '100%', height: '100%' },
  size: { alignSelf: 'flex-start', backgroundColor: colors.chipBg, borderRadius: radii.tag, paddingHorizontal: 6 },
  name: { minHeight: 36, marginTop: 2 },
  priceRow: { flexDirection: 'row', alignItems: 'baseline', gap: 6, marginTop: 6 },
  mrp: { textDecorationLine: 'line-through' },
  offWrap: { position: 'absolute', top: 14, left: 14 },  // over the photo (card padding 8 + 6)
  action: { position: 'absolute', right: 6, bottom: 6 },
  add: {
    minHeight: tap.add,
    minWidth: 72,
    paddingHorizontal: 12,
    borderRadius: radii.add,
    borderWidth: 1.5,
    borderColor: colors.shopGreen,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  notify: { borderColor: colors.chipBorder, maxWidth: 124 },
  addText: { fontSize: 14, letterSpacing: 0.5 },
});

/** Re-render only when what the card shows changes. Callbacks are left out: they only call the cart store and look up
 *  this card's own item, which is in every list the card was rendered from. */
export const itemCardPropsEqual = (a: ItemCardProps, b: ItemCardProps): boolean =>
  a.item === b.item && a.lang === b.lang && a.qty === b.qty && a.variantId === b.variantId && a.labels === b.labels;

export const ItemCard = memo(ItemCardBase, itemCardPropsEqual);
