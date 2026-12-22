import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, View } from 'react-native';
import { colors, radii, rupees, shadows, tags, veils } from '@sampath/shared';
import { AppText, FONT } from './Text';
import { Icon } from './Icon';
import { Picture } from './Picture';
import { pressScale, tapHaptic, useReducedMotion } from './press';

export interface CartBarLabels {
  items: (n: number) => string;
  moreForFree: (amount: string) => string;
  free: string;
  viewCart: string;
}

export interface CartThumb { id: string; image: string | null; name: string }

export interface CartBarProps {
  itemCount: number;
  /** Null while the server quote is not there: the bar never shows a made-up ₹0. */
  total: number | null;
  /** Rupees still needed for free delivery; 0 or less means unlocked. Null before the delivery zone is known. */
  freeDeliveryGap: number | null;
  /** The cart is below the shop's minimum: said first, because no order is possible yet. */
  below?: { title: string; note: string | null; progress: number } | null;
  labels: CartBarLabels;
  onOpenCart: () => void;
  /** Pictures of what is in the cart, newest last; at most three are drawn. */
  thumbs?: CartThumb[];
}

const HIDDEN = 140;

/** D-031: floats over the list. Rises with the first item, nods when the count changes, sinks when the cart is emptied. */
export function CartBar(p: CartBarProps) {
  const reduced = useReducedMotion();
  const visible = p.itemCount > 0;
  const [shown, setShown] = useState(visible);
  const slide = useRef(new Animated.Value(reduced ? 0 : HIDDEN)).current;
  const nod = useRef(new Animated.Value(1)).current;
  const grow = useRef(new Animated.Value(1)).current;
  // While it sinks, the bar keeps its last contents instead of "0 items".
  const last = useRef(p);
  if (visible) last.current = p;
  const { itemCount, total, freeDeliveryGap, labels, onOpenCart, thumbs = [], below = null } = last.current;

  useEffect(() => {
    if (visible) {
      setShown(true);
      if (reduced) slide.setValue(0);
      else Animated.spring(slide, { toValue: 0, friction: 9, tension: 70, useNativeDriver: true }).start();
      return;
    }
    if (reduced) { setShown(false); return; }
    const out = Animated.timing(slide, { toValue: HIDDEN, duration: 200, easing: Easing.in(Easing.cubic), useNativeDriver: true });
    out.start(({ finished }) => { if (finished) setShown(false); });
    return () => out.stop();
  }, [visible, reduced, slide]);

  const count = useRef(itemCount);
  useEffect(() => {
    if (count.current === itemCount) return;
    count.current = itemCount;
    if (reduced) return;
    nod.setValue(0.97);
    grow.setValue(0.8);
    Animated.parallel([
      Animated.spring(nod, { toValue: 1, friction: 4, tension: 160, useNativeDriver: true }),
      Animated.spring(grow, { toValue: 1, friction: 4, tension: 140, useNativeDriver: true }),
    ]).start();
  }, [itemCount, reduced, nod, grow]);

  if (!visible && !shown) return null;
  const known = freeDeliveryGap !== null && total !== null;
  const unlocked = known && freeDeliveryGap <= 0;
  const progress = !known ? 0 : unlocked ? 100 : Math.max(0, Math.min(100, Math.round((total / (total + freeDeliveryGap)) * 100)));

  return (
    <Animated.View style={[styles.wrap, { transform: [{ translateY: slide }, { scale: nod }] }]}>
      <Pressable testID="cartbar" accessibilityRole="button" accessibilityLabel={labels.viewCart} accessibilityHint={below ? [below.title, below.note].filter(Boolean).join('. ') : undefined} onPress={() => { tapHaptic(); onOpenCart(); }} style={(s) => [styles.shell, below && styles.shellBelow, pressScale(reduced, s)]}>
        {below ? (
          <View style={styles.free}>
            <View style={styles.freeRow}>
              <Icon name="bag" size={16} color={colors.creamInk} strokeWidth={2.4} />
              <AppText color={colors.creamInk} style={[styles.freeText, styles.belowTitle]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>{below.title}</AppText>
            </View>
            <View style={[styles.track, styles.trackBelow]}><View testID="cartbar-progress" style={[styles.fill, styles.fillBelow, { width: `${below.progress}%` }]} /></View>
            {below.note ? <AppText color={colors.creamText} style={styles.belowNote} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>{below.note}</AppText> : null}
          </View>
        ) : known ? (
          <View style={styles.free}>
            <View style={styles.freeRow}>
              <Icon name={unlocked ? 'check' : 'truck'} size={15} color={colors.shopGreen} strokeWidth={2.4} />
              <AppText color={colors.headerGreen} style={styles.freeText} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
                {unlocked ? labels.free : labels.moreForFree(rupees(freeDeliveryGap))}
              </AppText>
            </View>
            <View style={styles.track}><View testID="cartbar-progress" style={[styles.fill, { width: `${progress}%` }]} /></View>
          </View>
        ) : null}
        <View style={styles.bar}>
          {thumbs.length > 0 ? (
            <Animated.View style={[styles.thumbs, { transform: [{ scale: grow }] }]}>
              {thumbs.slice(-3).map((x, i) => (
                <View key={x.id} testID="cartbar-thumb" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[styles.thumb, i > 0 && styles.overlap]}>
                  <Picture uri={x.image} name={x.name} glyph={18} style={styles.pic} />
                </View>
              ))}
            </Animated.View>
          ) : <View style={styles.bag}><Icon name="bag" size={20} color={colors.white} /></View>}
          <AppText color={colors.white} style={styles.count} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>
            {total === null ? labels.items(itemCount) : `${labels.items(itemCount)} · ${rupees(total)}`}
          </AppText>
          <View style={styles.view}>
            <AppText color={colors.white} style={styles.viewText} numberOfLines={1}>{labels.viewCart}</AppText>
            <View style={styles.go}><Icon name="chevronRight" size={16} color={colors.shopGreen} strokeWidth={3} /></View>
          </View>
        </View>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: { paddingHorizontal: 12, paddingTop: 8, paddingBottom: 10 },
  shell: { borderRadius: radii.surface, backgroundColor: tags.free.bg, boxShadow: shadows.float },
  free: { paddingHorizontal: 14, paddingTop: 7, paddingBottom: 8, gap: 6 },
  freeRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  freeText: { flex: 1, fontFamily: FONT.bodyStrong, fontSize: 12.5, lineHeight: 18 },
  track: { height: 4, borderRadius: 2, backgroundColor: colors.white, overflow: 'hidden' },
  fill: { height: 4, borderRadius: 2, backgroundColor: colors.shopGreen },
  shellBelow: { backgroundColor: colors.cream },
  belowTitle: { fontFamily: FONT.title, fontSize: 14, lineHeight: 20 },
  belowNote: { fontSize: 12, lineHeight: 17 },
  trackBelow: { backgroundColor: colors.creamLine },
  fillBelow: { backgroundColor: colors.creamInk },
  bar: { minHeight: 58, borderRadius: radii.surface, backgroundColor: colors.shopGreen, flexDirection: 'row', alignItems: 'center', gap: 8, paddingLeft: 10, paddingRight: 10 },
  thumbs: { flexDirection: 'row' },
  thumb: { width: 36, height: 36, borderRadius: 12, borderWidth: 2, borderColor: colors.white, overflow: 'hidden', backgroundColor: colors.white },
  overlap: { marginLeft: -22 },
  pic: { width: '100%', height: '100%' },
  bag: { width: 38, height: 38, borderRadius: 12, backgroundColor: veils.onGreen, alignItems: 'center', justifyContent: 'center' },
  count: { flex: 1, fontFamily: FONT.title, fontSize: 14, lineHeight: 21 },
  view: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  viewText: { fontFamily: FONT.title, fontSize: 14, lineHeight: 21 },
  go: { width: 24, height: 24, borderRadius: 12, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center' },
});
