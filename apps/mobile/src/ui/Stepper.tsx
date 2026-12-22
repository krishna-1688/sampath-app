import { useEffect, useRef } from 'react';
import { Animated, Pressable, StyleSheet, View } from 'react-native';
import { colors, radii, tap } from '@sampath/shared';
import { AppText } from './Text';
import { Icon } from './Icon';
import { CONTROL_H, CONTROL_W, usePopIn } from './AddButton';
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
  /** Pop in: the counter has just taken the place of ADD. */
  enter?: boolean;
}

export function Stepper({ value, max, onChange, onRemove, labels, testID, enter = false }: StepperProps) {
  const shown = Math.max(0, value);
  const atMax = shown >= max;
  const reduced = useReducedMotion();
  const pop = usePopIn(enter);
  // The number rolls in from below when it goes up and from above when it goes down.
  const roll = useRef(new Animated.Value(0)).current;
  const last = useRef(shown);
  useEffect(() => {
    if (last.current === shown) return;
    const up = shown > last.current;
    last.current = shown;
    if (reduced) return;
    roll.setValue(up ? 14 : -14);
    Animated.spring(roll, { toValue: 0, friction: 7, tension: 170, useNativeDriver: true }).start();
  }, [shown, reduced, roll]);
  const opacity = roll.interpolate({ inputRange: [-14, 0, 14], outputRange: [0.1, 1, 0.1], extrapolate: 'clamp' });
  return (
    <View testID={testID} style={styles.box} accessibilityLabel={labels.value(shown)}>
      <Animated.View style={[styles.face, pop]} />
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
        <Icon name="minus" size={16} color={colors.white} strokeWidth={3} />
      </Pressable>
      <Animated.View testID="stepper-value" style={{ opacity, transform: [{ translateY: roll }] }}>
        <AppText variant="price" color={colors.white}>{String(shown)}</AppText>
      </Animated.View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={atMax ? labels.max : labels.increase}
        accessibilityState={{ disabled: atMax }}
        disabled={atMax}
        hitSlop={4}
        onPress={() => {
          tapHaptic();
          onChange(shown + 1);
        }}
        style={[styles.btn, atMax && styles.off]}
      >
        <Icon name="plus" size={16} color={colors.white} strokeWidth={3} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { width: CONTROL_W, minHeight: tap.min, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  face: { position: 'absolute', left: 0, right: 0, top: (tap.min - CONTROL_H) / 2, height: CONTROL_H, borderRadius: radii.add, backgroundColor: colors.shopGreen },
  btn: { width: 32, minHeight: tap.min, alignItems: 'center', justifyContent: 'center' },
  off: { opacity: 0.4 },
});
