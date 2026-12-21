import { useEffect, useRef } from 'react';
import { Animated, Pressable, StyleSheet, View } from 'react-native';
import { colors, radii, tap } from '@sampath/shared';
import { AppText } from './Text';
import { tapHaptic, useReducedMotion } from './press';

export interface StepperLabels {
  increase: string;
  decrease: string;
  /** Spoken instead of `increase` once the maximum is reached. */
  max: string;
  value: (n: number) => string;
}

export interface StepperProps {
  value: number;
  max: number;
  onChange: (n: number) => void;
  onRemove: () => void;
  labels: StepperLabels;
  testID?: string;
}

export function Stepper({ value, max, onChange, onRemove, labels, testID }: StepperProps) {
  const shown = Math.max(0, value);
  const atMax = shown >= max;
  const reduced = useReducedMotion();
  const pop = useRef(new Animated.Value(1)).current;
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    if (reduced) return;
    pop.setValue(1.22);
    Animated.spring(pop, { toValue: 1, friction: 4, tension: 180, useNativeDriver: true }).start();
  }, [shown, reduced, pop]);
  return (
    <View testID={testID} style={styles.box} accessibilityLabel={labels.value(shown)}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={labels.decrease}
        hitSlop={4}
        onPress={() => {
          tapHaptic();
          if (shown <= 1) onRemove();
          else onChange(shown - 1);
        }}
        style={styles.btn}
      >
        <AppText variant="price" color={colors.white} style={styles.sign}>−</AppText>
      </Pressable>
      <Animated.View testID="stepper-value" style={{ transform: [{ scale: pop }] }}>
        <AppText variant="price" color={colors.white}>{String(shown)}</AppText>
      </Animated.View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={atMax ? labels.max : labels.increase}
        accessibilityState={{ disabled: atMax }}
        disabled={atMax}
        onPress={() => {
          tapHaptic();
          onChange(shown + 1);
        }}
        style={[styles.btn, atMax && styles.off]}
      >
        <AppText variant="price" color={colors.white} style={styles.sign}>+</AppText>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    minHeight: tap.min,
    minWidth: 88,
    borderRadius: radii.add,
    backgroundColor: colors.shopGreen,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  btn: { width: 32, minHeight: tap.min, alignItems: 'center', justifyContent: 'center' },
  sign: { fontSize: 19 },
  off: { opacity: 0.4 },
});
