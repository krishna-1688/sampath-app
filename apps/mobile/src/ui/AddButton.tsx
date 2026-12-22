import { useEffect, useRef } from 'react';
import { Animated, Pressable, StyleSheet, View } from 'react-native';
import { colors, radii, tap } from '@sampath/shared';
import { AppText, FONT } from './Text';
import { Icon } from './Icon';
import { pressScale, tapHaptic, useReducedMotion } from './press';

/** ADD and the counter are the same size, so one turns into the other in place. */
export const CONTROL_W = 88;
export const CONTROL_H = 36;

/** Grows from 0.86 when the control appears after a tap; still on the first drawing of a list. */
export function usePopIn(play: boolean) {
  const reduced = useReducedMotion();
  const v = useRef(new Animated.Value(play ? 0.86 : 1)).current;
  useEffect(() => {
    if (!play) return;
    if (reduced) v.setValue(1);
    else Animated.spring(v, { toValue: 1, friction: 5, tension: 160, useNativeDriver: true }).start();
  }, [play, reduced, v]);
  return { transform: [{ scale: v }] };
}

export interface AddButtonProps {
  label: string;
  accessibilityLabel: string;
  onPress: () => void;
  /** Already in the cart (a product with several sizes): the count, on green. */
  count?: number;
  /** Opens a choice of sizes. */
  options?: boolean;
  quiet?: boolean;
  disabled?: boolean;
  testID?: string;
}

export function AddButton({ label, accessibilityLabel, onPress, count = 0, options, quiet, disabled, testID }: AddButtonProps) {
  const reduced = useReducedMotion();
  const filled = count > 0;
  const ink = quiet ? colors.textMuted : filled ? colors.white : colors.shopGreen;
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={accessibilityLabel} accessibilityState={{ disabled: !!disabled }} disabled={disabled}
      onPress={() => { tapHaptic(); onPress(); }} style={(s) => [styles.tap, disabled && styles.off, pressScale(reduced, s)]}>
      <View style={[styles.face, quiet && styles.quiet, filled && styles.filled]}>
        <AppText color={ink} style={styles.text} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>{filled ? String(count) : label}</AppText>
        {options ? <Icon name="chevronDown" size={14} color={ink} strokeWidth={2.8} /> : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  tap: { width: CONTROL_W, minHeight: tap.add, justifyContent: 'center' },
  face: { height: CONTROL_H, borderRadius: radii.add, borderWidth: 1.2, borderColor: colors.shopGreen, backgroundColor: colors.shopGreenTint, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 3, paddingHorizontal: 6 },
  quiet: { borderColor: colors.chipBorder, backgroundColor: colors.white },
  filled: { backgroundColor: colors.shopGreen },
  off: { opacity: 0.45 },
  text: { fontFamily: FONT.title, fontSize: 14, lineHeight: 20, letterSpacing: 0.4, flexShrink: 1 },
});
