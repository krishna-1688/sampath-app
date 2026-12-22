import { memo, useEffect, useRef } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { colors, pickName, radii, rupees, type Lang } from '@sampath/shared';
import type { Item } from '@sampath/api';
import { AppText, FONT } from './Text';
import { AddButton } from './AddButton';
import { Picture } from './Picture';
import { Stepper, type StepperLabels } from './Stepper';
import { pressScale, useReducedMotion } from './press';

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
  // The counter pops only when it replaces ADD while the card is on screen, not when a list with cart items opens.
  const before = useRef(qty);
  const entering = before.current === 0 && qty > 0;
  useEffect(() => { before.current = qty; }, [qty]);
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
        <Pressable accessible={false} onPress={() => p.onPress(item.id)} style={(s) => pressScale(reduced, s)}>
          <Picture uri={item.image} name={item.name_en} glyph={54} style={styles.photo} />
        </Pressable>
        <View style={styles.action}>
          {soldOut ? (
            <AddButton quiet label={labels.notify} accessibilityLabel={labels.notify} onPress={() => p.onNotify(item.id)} />
          ) : qty > 0 && !many ? (
            <Stepper
              enter={entering}
              value={qty}
              max={v.max_qty}
              labels={labels.stepper}
              onChange={(n) => p.onChange(v.id, n)}
              onRemove={() => p.onRemove(v.id)}
            />
          ) : (
            <AddButton testID="add" label={labels.add} accessibilityLabel={many ? labels.sizes : labels.add} options={many} count={many ? qty : 0}
              onPress={() => (many ? p.onOpenSizes(item.id) : p.onAdd(v.id))} />
          )}
        </View>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={pickName(item, lang)}
        onPress={() => p.onPress(item.id)}
        style={(s) => [styles.info, pressScale(reduced, s)]}
      >
        <View style={styles.priceRow}>
          <AppText style={styles.price}>{rupees(v.price)}</AppText>
          {discounted ? <AppText variant="caption" color={colors.textMuted} style={styles.mrp}>{rupees(v.mrp)}</AppText> : null}
        </View>
        <AppText numberOfLines={2} style={styles.name}>{pickName(item, lang)}</AppText>
        {secondary ? <AppText color={colors.textMuted} numberOfLines={1} style={styles.second}>{secondary}</AppText> : null}
        <AppText color={colors.textChip} style={styles.size} testID="size" numberOfLines={1}>{many ? `${v.size} ▾` : v.size}</AppText>
      </Pressable>

      {discounted && v.off_pct > 0 ? (
        <View testID="off" style={styles.off} pointerEvents="none">
          <AppText color={colors.white} style={styles.offText}>{labels.off(v.off_pct)}</AppText>
        </View>
      ) : null}
    </View>
  );
}

// No shadow and no frame around the card: lists stay light to draw and the pictures carry the page.
const styles = StyleSheet.create({
  card: { gap: 2 },
  soldOut: { opacity: 0.55 },
  photoWrap: { paddingBottom: 20 },
  photo: { aspectRatio: 1, borderRadius: radii.card, borderWidth: 1, borderColor: colors.divider },
  // Sits on the lower edge of the picture: 36 px face, half of it below; the padding keeps it inside its parent, where Android takes touches.
  action: { position: 'absolute', right: 6, bottom: 0 },
  info: { gap: 1, paddingHorizontal: 2 },
  priceRow: { flexDirection: 'row', alignItems: 'baseline', gap: 6 },
  price: { fontFamily: FONT.title, fontSize: 17, lineHeight: 24 },
  mrp: { textDecorationLine: 'line-through' },
  name: { fontFamily: FONT.bodyStrong, fontSize: 14, lineHeight: 20 },
  second: { fontSize: 12, lineHeight: 17 },
  size: { alignSelf: 'flex-start', marginTop: 4, fontSize: 12, lineHeight: 18, backgroundColor: colors.chipBg, borderRadius: radii.tag, paddingHorizontal: 7, overflow: 'hidden' },
  off: { position: 'absolute', top: 0, left: 0, backgroundColor: colors.kumkum, borderTopLeftRadius: radii.card, borderBottomRightRadius: radii.add, paddingHorizontal: 9, paddingVertical: 2 },
  offText: { fontFamily: FONT.title, fontSize: 11, lineHeight: 16 },
});

/** Re-render only when what the card shows changes. Callbacks are left out: they only call the cart store and look up
 *  this card's own item, which is in every list the card was rendered from. */
export const itemCardPropsEqual = (a: ItemCardProps, b: ItemCardProps): boolean =>
  a.item === b.item && a.lang === b.lang && a.qty === b.qty && a.variantId === b.variantId && a.labels === b.labels;

export const ItemCard = memo(ItemCardBase, itemCardPropsEqual);
