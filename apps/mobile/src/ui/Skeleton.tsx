import { useEffect, useRef } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import { colors, radii } from '@sampath/shared';
import { useReducedMotion } from './press';

/** Grey placeholder rows. The pulse is skipped when the phone asks for reduced motion. */
export function Skeleton({ rows, rowHeight = 72 }: { rows: number; rowHeight?: number }) {
  const reduced = useReducedMotion();
  const opacity = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (reduced) {
      opacity.setValue(1);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, { toValue: 0.5, duration: 700, useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 1, duration: 700, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [reduced, opacity]);

  return (
    <View accessibilityRole="progressbar" style={styles.wrap}>
      {Array.from({ length: Math.max(0, rows) }, (_, i) => (
        <Animated.View key={i} testID="skeleton-row" style={[styles.row, { height: rowHeight, opacity }]} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 10 },
  row: { backgroundColor: colors.chipBg, borderRadius: radii.card },
});
