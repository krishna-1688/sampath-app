import { useEffect, useRef } from 'react';
import { Animated, Pressable, StyleSheet, View } from 'react-native';
import { colors, radii, rupees } from '@sampath/shared';
import { AppText } from './Text';
import { useReducedMotion } from './press';

export interface CartBarLabels {
  items: (n: number) => string;
  moreForFree: (amount: string) => string;
  free: string;
  viewCart: string;
}

export interface CartBarProps {
  itemCount: number;
  /** Null while the server quote is not there: the bar never shows a made-up ₹0. */
  total: number | null;
  /** Rupees still needed for free delivery; 0 or less means unlocked. Null before the delivery zone is known. */
  freeDeliveryGap: number | null;
  labels: CartBarLabels;
  onOpenCart: () => void;
}

export function CartBar({ itemCount, total, freeDeliveryGap, labels, onOpenCart }: CartBarProps) {
  const reduced = useReducedMotion();
  const slide = useRef(new Animated.Value(reduced ? 0 : 80)).current;
  const visible = itemCount > 0;

  useEffect(() => {
    if (!visible) return;
    if (reduced) {
      slide.setValue(0);
      return;
    }
    Animated.timing(slide, { toValue: 0, duration: 200, useNativeDriver: true }).start();
  }, [visible, reduced, slide]);

  if (!visible) return null;
  const known = freeDeliveryGap !== null && total !== null;
  const unlocked = known && freeDeliveryGap <= 0;
  const progress = !known ? 0 : unlocked ? 100 : Math.max(0, Math.min(100, Math.round((total / (total + freeDeliveryGap)) * 100)));

  return (
    <Animated.View style={[styles.wrap, { transform: [{ translateY: slide }] }]}>
      <Pressable
        testID="cartbar"
        accessibilityRole="button"
        accessibilityLabel={labels.viewCart}
        onPress={onOpenCart}
        style={styles.bar}
      >
        <View style={styles.row}>
          <View style={styles.texts}>
            <AppText variant="price" color={colors.white} style={styles.count} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>
              {total === null ? labels.items(itemCount) : `${labels.items(itemCount)} · ${rupees(total)}`}
            </AppText>
            {known ? (
              <AppText variant="caption" color={colors.turmeric} numberOfLines={1}>
                {unlocked ? labels.free : labels.moreForFree(rupees(freeDeliveryGap))}
              </AppText>
            ) : null}
          </View>
          <View style={styles.view}>
            <AppText variant="price" color={colors.white} numberOfLines={1}>{labels.viewCart} ›</AppText>
          </View>
        </View>
        <View style={styles.track}>
          <View testID="cartbar-progress" style={[styles.fill, { width: `${progress}%` }]} />
        </View>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: { paddingHorizontal: 12, paddingTop: 8, paddingBottom: 14 },
  bar: { minHeight: 66, borderRadius: radii.card, backgroundColor: colors.shopGreen, justifyContent: 'center', overflow: 'hidden', paddingHorizontal: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  texts: { flex: 1 },
  count: { fontSize: 16 },
  view: { minHeight: 40, borderRadius: radii.buttonSecondary, paddingHorizontal: 12, justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.14)' },
  track: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 4, backgroundColor: 'rgba(255,255,255,0.18)' },
  fill: { height: 4, backgroundColor: colors.turmeric },
});
