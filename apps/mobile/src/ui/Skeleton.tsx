import { useEffect, useRef } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import { colors, radii } from '@sampath/shared';
import { useReducedMotion } from './press';

function usePulse() {
  const reduced = useReducedMotion();
  const opacity = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (reduced) {
      opacity.setValue(1);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, { toValue: 0.45, duration: 750, useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 1, duration: 750, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [reduced, opacity]);
  return opacity;
}

/** Grey placeholder rows. The pulse is skipped when the phone asks for reduced motion. */
export function Skeleton({ rows, rowHeight = 72 }: { rows: number; rowHeight?: number }) {
  const opacity = usePulse();
  return (
    <View accessibilityRole="progressbar" style={styles.wrap}>
      {Array.from({ length: Math.max(0, rows) }, (_, i) => (
        <Animated.View key={i} testID="skeleton-row" style={[styles.row, { height: rowHeight, opacity }]} />
      ))}
    </View>
  );
}

/** Two columns of product-card shapes while a listing loads. */
export function GridSkeleton({ cards = 6 }: { cards?: number }) {
  const opacity = usePulse();
  return (
    <View accessibilityRole="progressbar" style={styles.grid}>
      {Array.from({ length: cards }, (_, i) => (
        <Animated.View key={i} testID="skeleton-row" style={[styles.card, { opacity }]}>
          <View style={styles.pic} />
          <View style={[styles.bar, { width: '40%' }]} />
          <View style={[styles.bar, { width: '85%' }]} />
          <View style={[styles.bar, { width: '55%' }]} />
        </Animated.View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 12 },
  row: { backgroundColor: colors.divider, borderRadius: radii.card },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 20 },
  card: { width: '48%', gap: 8 },
  pic: { aspectRatio: 1, borderRadius: radii.card, backgroundColor: colors.divider },
  bar: { height: 12, borderRadius: 6, backgroundColor: colors.divider },
});
