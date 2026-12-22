import { useEffect, useRef } from 'react';
import { Animated, Pressable, StyleSheet, View } from 'react-native';
import { colors, tap, type Lang } from '@sampath/shared';
import { AppText, FONT } from './Text';
import { tapHaptic, useReducedMotion } from './press';

const SEG = 38;
const SIDES = [['ta', 'த'], ['en', 'EN']] as const;

export interface LanguagePillProps {
  lang: Lang;
  tone?: 'light' | 'green';
  /** Spoken name; when left out, the other language's own name. */
  label?: string;
  onToggle: () => void;
}

/** D-031: த | EN in one round pill. The thumb slides to the chosen language. */
export function LanguagePill({ lang, tone = 'light', label, onToggle }: LanguagePillProps) {
  const other = lang === 'ta' ? 'en' : 'ta';
  const reduced = useReducedMotion();
  const x = useRef(new Animated.Value(lang === 'ta' ? 0 : SEG)).current;
  useEffect(() => {
    const to = lang === 'ta' ? 0 : SEG;
    if (reduced) x.setValue(to);
    else Animated.spring(x, { toValue: to, friction: 9, tension: 110, useNativeDriver: true }).start();
  }, [lang, reduced, x]);
  const green = tone === 'green';
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label ?? (other === 'ta' ? 'தமிழ்' : 'English')} style={styles.tap}
      onPress={() => { tapHaptic(); onToggle(); }}>
      <View testID="lang-switch" style={[styles.pill, { backgroundColor: green ? colors.headerChip : colors.chipBg, borderColor: green ? colors.headerChip : colors.border }]}>
        <Animated.View testID="lang-thumb" style={[styles.thumb, { backgroundColor: green ? colors.white : colors.shopGreen, transform: [{ translateX: x }] }]} />
        {SIDES.map(([key, text]) => {
          const on = key === lang;
          const ink = green ? (on ? colors.headerGreen : colors.onGreenSoft) : on ? colors.white : colors.textChip;
          return <View key={key} style={styles.seg}><AppText color={ink} style={styles.text}>{text}</AppText></View>;
        })}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  tap: { minHeight: tap.min, justifyContent: 'center' },
  pill: { height: 36, padding: 2, borderWidth: 1, borderRadius: 999, flexDirection: 'row', overflow: 'hidden' },
  thumb: { position: 'absolute', top: 2, left: 2, width: SEG, height: 30, borderRadius: 999 },
  seg: { width: SEG, height: 30, alignItems: 'center', justifyContent: 'center' },
  text: { fontFamily: FONT.title, fontSize: 13, lineHeight: 20, textAlign: 'center' },
});
