import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { colors, shadows, tags } from '@sampath/shared';
import { AppText, FONT } from './Text';
import { pressScale, tapHaptic, useReducedMotion } from './press';

export type NavKey = 'home' | 'categories' | 'orders' | 'account';
export interface NavLabels extends Record<NavKey, string> {
  /** Accessibility label of the whole bar. */
  main: string;
}

const KEYS: NavKey[] = ['home', 'categories', 'orders', 'account'];

function Icon({ k, color, on }: { k: NavKey; color: string; on: boolean }) {
  const tint = colors.white;
  const p = { width: 22, height: 22, viewBox: '0 0 24 24', fill: on ? tint : 'none', stroke: color, strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
  switch (k) {
    case 'home':
      return <Svg {...p}><Path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" /></Svg>;
    case 'categories':
      return (
        <Svg {...p}>
          <Rect x="3" y="3" width="7.5" height="7.5" rx="2" /><Rect x="13.5" y="3" width="7.5" height="7.5" rx="2" />
          <Rect x="3" y="13.5" width="7.5" height="7.5" rx="2" /><Rect x="13.5" y="13.5" width="7.5" height="7.5" rx="2" />
        </Svg>
      );
    case 'orders':
      return <Svg {...p}><Path d="M6 2h12v20l-3-2-3 2-3-2-3 2z" /><Path d="M9 7h6M9 11h6M9 15h4" /></Svg>;
    case 'account':
      return <Svg {...p}><Circle cx="12" cy="8" r="4" /><Path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" /></Svg>;
  }
}

export function BottomNav({ active, labels, onSelect }: { active: NavKey; labels: NavLabels; onSelect: (k: NavKey) => void }) {
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();
  return (
    <View testID="bottom-nav" accessibilityLabel={labels.main} style={[styles.bar, { paddingBottom: Math.max(insets.bottom, 8) }]}>
      {KEYS.map((k) => {
        const on = k === active;
        const color = on ? colors.shopGreen : colors.textMuted;
        return (
          <Pressable
            key={k}
            testID={`tab-${k}`}
            accessibilityRole="button"
            accessibilityLabel={labels[k]}
            accessibilityState={{ selected: on }}
            onPress={() => { tapHaptic(); onSelect(k); }}
            style={(s) => [styles.tab, pressScale(reduced, s)]}
          >
            <View style={[styles.pill, on && styles.pillOn]}>
              <Icon k={k} color={color} on={on} />
            </View>
            <AppText testID={`tab-label-${k}`} color={color} style={[styles.label, on && styles.labelOn]} numberOfLines={1}>
              {labels[k]}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', backgroundColor: colors.white, paddingHorizontal: 8, paddingTop: 6, boxShadow: shadows.bar },
  tab: { flex: 1, minHeight: 52, alignItems: 'center', justifyContent: 'center', gap: 3 },
  pill: { width: 56, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  pillOn: { backgroundColor: tags.free.bg },
  label: { fontSize: 11.5, lineHeight: 16 },
  labelOn: { fontFamily: FONT.bodyStrong },
});
