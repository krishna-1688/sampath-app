import { StyleSheet, View } from 'react-native';
import { colors, nextSlot, slotLabel, t, type Lang } from '@sampath/shared';
import { AppText } from '../../ui/Text';

/** "13:00" -> "1 PM". */
function clock(hhmm: string): string {
  const h = Number(hhmm.slice(0, 2));
  return `${((h + 11) % 12) + 1} ${h >= 12 ? 'PM' : 'AM'}`;
}

/** "Today, 4 – 7 PM · order by 1 PM" (or "Tomorrow, 10 AM – 1 PM" once today's cutoff has passed). Times are IST. */
export function slotText(now: Date, lang: Lang): string {
  const s = t(lang).homePage;
  const slot = nextSlot(now);
  const range = slotLabel(slot).replace('–', ' – ').replace(/ {2,}/g, ' ');
  if (slot.day === 'tomorrow') return `${s.tomorrow}, ${range}`;
  return `${s.today}, ${range} · ${s.orderBy} ${clock(slot.cutoff)}`;
}

export function SlotHeader({ now, lang, address }: { now: Date; lang: Lang; address: string | null }) {
  const s = t(lang).homePage;
  return (
    <View style={styles.box}>
      <AppText variant="bodyStrong" color={colors.turmeric}>{slotText(now, lang)}</AppText>
      <AppText variant="small" color={colors.white}>{address ?? s.setLocation}</AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { backgroundColor: colors.headerGreen, paddingHorizontal: 16, paddingTop: 12, paddingBottom: 8, gap: 2 },
});
