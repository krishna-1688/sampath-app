import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, radii, tags as tagTone, tap, t, type Lang } from '@sampath/shared';
import { AppText, FONT } from '../../ui/Text';
import { Button } from '../../ui/Button';
import { Icon } from '../../ui/Icon';

export const RATE_MAX_COMMENT = 500;
export const RATE_TAGS = ['on_time', 'well_packed', 'fresh_vegetables', 'polite_rider', 'fair_prices', 'swap_fine'] as const;

export interface RateViewProps {
  lang: Lang;
  orderLine: string;
  stars: number;
  tags: string[];
  comment: string;
  state: 'idle' | 'sending' | 'sent' | 'error' | 'too_long';
  onStars: (n: number) => void;
  onTag: (k: string) => void;
  onComment: (s: string) => void;
  onSend: () => void;
  onLater: () => void;
  /** "Delivered at 5:48 PM · Paid ₹752 by UPI" (design 24); hidden when unknown. */
  delivered?: string | null;
}

function Star({ on }: { on: boolean }) {
  return (
    <Svg width={38} height={38} viewBox="0 0 24 24">
      <Path d="M12 2.8l2.8 5.8 6.3.9-4.6 4.4 1.1 6.3L12 17.2l-5.6 3 1.1-6.3-4.6-4.4 6.3-.9z"
        fill={on ? colors.turmeric : 'none'} stroke={on ? colors.turmeric : colors.chipBorder} strokeWidth={1.6} strokeLinejoin="round" />
    </Svg>
  );
}

/** Design 24: rate a delivered order. */
export function RateView(p: RateViewProps) {
  const s = t(p.lang).ratePage;
  const insets = useSafeAreaInsets();
  const word = (s.stars as Record<string, string>)[String(p.stars)];
  const tagName = s.tag as Record<string, string>;
  return (
    <View style={[styles.page, { paddingTop: insets.top }]}>
      <View style={styles.top}>
        <Pressable accessibilityRole="button" accessibilityLabel={t(p.lang).sizeSheet.close} onPress={p.onLater} style={styles.iconBtn}>
          <Icon name="close" size={22} strokeWidth={2.4} />
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel={s.later} onPress={p.onLater} style={styles.later}>
          <AppText style={styles.laterText}>{s.later}</AppText>
        </Pressable>
      </View>
      <ScrollView contentContainerStyle={styles.screen} keyboardShouldPersistTaps="handled">
        {p.delivered ? (
          <View style={styles.pill}>
            <Icon name="check" size={16} color={tagTone.free.fg} strokeWidth={2.6} />
            <AppText style={styles.pillText}>{p.delivered}</AppText>
          </View>
        ) : null}
        <AppText accessibilityRole="header" style={styles.title}>{s.title}</AppText>
        <AppText style={styles.orderLine}>{p.orderLine}</AppText>
        <View style={styles.stars} accessibilityRole="radiogroup">
          {[1, 2, 3, 4, 5].map((n) => (
            <Pressable key={n} accessibilityRole="radio" accessibilityLabel={s.star.replace('{n}', String(n))} accessibilityState={{ checked: p.stars === n }} onPress={() => p.onStars(n)} style={styles.star}>
              <Star on={n <= p.stars} />
            </Pressable>
          ))}
        </View>
        <AppText style={styles.word}>{word}</AppText>
        <AppText style={styles.sec}>{s.wentWell}</AppText>
        <View style={styles.tags}>
          {RATE_TAGS.map((k) => {
            const on = p.tags.includes(k);
            return (
              <Pressable key={k} accessibilityRole="checkbox" accessibilityLabel={tagName[k]} accessibilityState={{ checked: on }} onPress={() => p.onTag(k)} style={[styles.tag, on && styles.tagOn]}>
                {on ? <View testID={`tick-${k}`}><Icon name="check" size={14} color={colors.shopGreen} strokeWidth={2.6} /></View> : null}
                <AppText style={[styles.tagText, on && styles.tagTextOn]}>{tagName[k]}</AppText>
              </Pressable>
            );
          })}
        </View>
        <AppText style={styles.sec}>{s.better}<AppText style={styles.optional}>{` · ${s.optional}`}</AppText></AppText>
        <TextInput accessibilityLabel={s.better} multiline numberOfLines={3} placeholder={s.placeholder} placeholderTextColor={colors.textMuted} value={p.comment} onChangeText={p.onComment} style={styles.input} />
        {p.state === 'sent' ? <AppText variant="bodyStrong" color={colors.shopGreen}>{s.thanks}</AppText> : null}
        {p.state === 'error' ? <AppText variant="bodyStrong" color={colors.kumkum}>{s.error}</AppText> : null}
        {p.state === 'too_long' ? <AppText variant="bodyStrong" color={colors.kumkum}>{s.tooLong}</AppText> : null}
      </ScrollView>
      <View style={[styles.foot, { paddingBottom: 16 + insets.bottom }]}>
        <Button label={s.send} onPress={p.onSend} disabled={p.state === 'sending' || p.state === 'sent'} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.white },
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 6 },
  iconBtn: { width: tap.min, height: tap.min, alignItems: 'center', justifyContent: 'center' },
  later: { minHeight: tap.min, paddingHorizontal: 12, justifyContent: 'center' },
  laterText: { fontFamily: FONT.title, fontSize: 14, lineHeight: 19, color: colors.textChip },
  screen: { paddingHorizontal: 20, paddingBottom: 24, gap: 12 },
  pill: { alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: tagTone.free.bg, borderRadius: 20, paddingHorizontal: 14, paddingVertical: 8 },
  pillText: { fontFamily: FONT.title, fontSize: 12, lineHeight: 16, color: tagTone.free.fg },
  title: { fontFamily: FONT.title, fontSize: 24, lineHeight: 30, textAlign: 'center', marginTop: 8 },
  orderLine: { fontSize: 14, lineHeight: 20, color: colors.textMuted, textAlign: 'center' },
  stars: { flexDirection: 'row', justifyContent: 'center', gap: 4, marginTop: 8 },
  star: { width: 54, height: 54, alignItems: 'center', justifyContent: 'center' },
  word: { fontFamily: FONT.title, fontSize: 16, lineHeight: 21, color: colors.shopGreen, textAlign: 'center', marginBottom: 8 },
  sec: { fontFamily: FONT.title, fontSize: 15, lineHeight: 20 },
  optional: { fontFamily: undefined, fontSize: 14, color: colors.textMuted },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 8 },
  tag: { minHeight: tap.min, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: radii.chip, borderWidth: 1, borderColor: colors.chipBorder, backgroundColor: colors.white },
  tagOn: { borderColor: colors.shopGreen, backgroundColor: colors.shopGreenTint },
  tagText: { fontSize: 14, lineHeight: 19, color: colors.text },
  tagTextOn: { fontFamily: FONT.bodyStrong, color: colors.shopGreen },
  input: { minHeight: 90, borderWidth: 1, borderColor: colors.chipBorder, borderRadius: radii.image, padding: 14, fontSize: 14, color: colors.text, textAlignVertical: 'top' },
  foot: { paddingHorizontal: 20, paddingTop: 12 },
});
