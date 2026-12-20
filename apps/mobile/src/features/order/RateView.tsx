import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { colors, radii, tap, t, type Lang } from '@sampath/shared';
import { AppText } from '../../ui/Text';
import { Button } from '../../ui/Button';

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
}

export function RateView(p: RateViewProps) {
  const s = t(p.lang).ratePage;
  const word = (s.stars as Record<string, string>)[String(p.stars)];
  const tagName = s.tag as Record<string, string>;
  return (
    <ScrollView contentContainerStyle={styles.screen} keyboardShouldPersistTaps="handled">
      <Pressable accessibilityRole="button" accessibilityLabel={s.later} onPress={p.onLater} style={styles.later}><AppText variant="bodyStrong" color={colors.textMuted}>{s.later}</AppText></Pressable>
      <AppText variant="title" accessibilityRole="header" style={styles.center}>{s.title}</AppText>
      <AppText variant="body" color={colors.textMuted} style={styles.center}>{p.orderLine}</AppText>
      <View style={styles.stars} accessibilityRole="radiogroup">
        {[1, 2, 3, 4, 5].map((n) => (
          <Pressable key={n} accessibilityRole="radio" accessibilityLabel={s.star.replace('{n}', String(n))} accessibilityState={{ checked: p.stars === n }} onPress={() => p.onStars(n)} style={styles.star}>
            <AppText variant="title" color={n <= p.stars ? colors.turmeric : colors.chipBorder}>{n <= p.stars ? '★' : '☆'}</AppText>
          </Pressable>
        ))}
      </View>
      <AppText variant="bodyStrong" color={colors.shopGreen} style={styles.center}>{word}</AppText>
      <AppText variant="section">{s.wentWell}</AppText>
      <View style={styles.tags}>
        {RATE_TAGS.map((k) => {
          const on = p.tags.includes(k);
          return (
            <Pressable key={k} accessibilityRole="checkbox" accessibilityLabel={tagName[k]} accessibilityState={{ checked: on }} onPress={() => p.onTag(k)} style={[styles.tag, on && styles.tagOn]}>
              <AppText variant="bodyStrong" color={on ? colors.shopGreen : colors.text}>{tagName[k]}</AppText>
            </Pressable>
          );
        })}
      </View>
      <AppText variant="section">{`${s.better} · ${s.optional}`}</AppText>
      <TextInput accessibilityLabel={s.better} multiline numberOfLines={3} placeholder={s.placeholder} value={p.comment} onChangeText={p.onComment} style={styles.input} />
      {p.state === 'sent' ? <AppText variant="bodyStrong" color={colors.shopGreen}>{s.thanks}</AppText> : null}
      {p.state === 'error' ? <AppText variant="bodyStrong" color={colors.kumkum}>{s.error}</AppText> : null}
      {p.state === 'too_long' ? <AppText variant="bodyStrong" color={colors.kumkum}>{s.tooLong}</AppText> : null}
      <Button label={s.send} onPress={p.onSend} disabled={p.state === 'sending' || p.state === 'sent'} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { padding: 20, gap: 14, backgroundColor: colors.white },
  center: { textAlign: 'center' },
  later: { alignSelf: 'flex-end', minHeight: tap.min, justifyContent: 'center' },
  stars: { flexDirection: 'row', justifyContent: 'center', gap: 6 },
  star: { width: 52, height: 52, alignItems: 'center', justifyContent: 'center' },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tag: { minHeight: 40, paddingHorizontal: 14, justifyContent: 'center', borderRadius: radii.chip, borderWidth: 1, borderColor: colors.chipBorder },
  tagOn: { borderColor: colors.shopGreen, backgroundColor: colors.shopGreenTint },
  input: { minHeight: 90, borderWidth: 1, borderColor: colors.chipBorder, borderRadius: radii.image, padding: 12, textAlignVertical: 'top' },
});
