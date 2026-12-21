import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, radii, rupees, t, type Lang } from '@sampath/shared';
import type { PlacedOrder } from '@sampath/api';
import { AppText, FONT } from '../../ui/Text';
import { Button } from '../../ui/Button';
import { Icon } from '../../ui/Icon';
import { slotLabelText } from './SlotSheet';

export interface PlacedViewProps {
  lang: Lang;
  order: PlacedOrder;
  today: string;
  payMode: 'cash' | 'upi';
  missingRule: 'call' | 'replace' | 'remove';
  onTrack: () => void;
  onHome: () => void;
  /** Lines in the order, from the cart just sent. */
  itemCount?: number;
  /** "Home · Amman Kovil Street, Melur". */
  address?: string | null;
}

/** Design 16: the order went through. */
export function PlacedView({ lang, order, today, payMode, missingRule, onTrack, onHome, itemCount, address }: PlacedViewProps) {
  const all = t(lang);
  const s = all.placed;
  const other: Lang = lang === 'ta' ? 'en' : 'ta';
  const insets = useSafeAreaInsets();
  const slot = { day: order.slot_day, part: order.slot_part };
  const missing = { call: s.missCall, replace: s.missReplace, remove: s.missRemove }[missingRule];
  const mode = payMode === 'upi' ? all.cartPage.payUpi : all.cartPage.payCash;

  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={styles.body}>
        <View style={[styles.hero, { paddingTop: insets.top + 36 }]}>
          <View style={styles.tick}><Icon name="check" size={40} color={colors.headerGreen} strokeWidth={3} /></View>
          <AppText accessibilityRole="header" style={styles.title}>{s.title}</AppText>
          <AppText style={styles.otherTitle}>{t(other).placed.title}</AppText>
          <View style={styles.arrive}>
            <AppText style={styles.arriveKicker}>{s.arrives}</AppText>
            <AppText style={styles.arriveBig}>{slotLabelText(slot, today, lang)}</AppText>
            <AppText style={styles.arriveOther}>{slotLabelText(slot, today, other)}</AppText>
          </View>
        </View>

        <View style={styles.card}>
          <View style={styles.cardHead}>
            <AppText style={styles.orderNo}>{s.orderNo.replace('{n}', String(order.order_id))}</AppText>
          </View>
          {itemCount != null ? (
            <View style={styles.row}><AppText style={styles.key}>{s.items}</AppText><AppText style={styles.val}>{s.itemsN.replace('{n}', String(itemCount))}</AppText></View>
          ) : null}
          <View style={styles.row}>
            <AppText style={styles.key}>{s.toPay}</AppText>
            <View style={styles.payVal}>
              <AppText style={styles.payAmt}>{rupees(order.total)}</AppText>
              <AppText style={styles.payBy}>{s.payBy.replace('{mode}', mode)}</AppText>
            </View>
          </View>
          {address ? (
            <View style={styles.row}><AppText style={styles.key}>{s.deliverTo}</AppText><AppText style={[styles.val, styles.flexVal]} numberOfLines={2}>{address}</AppText></View>
          ) : null}
          <View style={styles.row}><AppText style={styles.key}>{s.ifMissing}</AppText><AppText style={[styles.val, styles.flexVal]}>{missing}</AppText></View>
        </View>

        <View style={styles.note}>
          <Icon name="edit" size={20} color={colors.creamInk} />
          <View style={styles.noteText}>
            <AppText style={styles.noteLine}>{s.untilPicking}</AppText>
            <AppText style={styles.noteLine}>{s.watchNote}</AppText>
          </View>
        </View>
      </ScrollView>
      <View style={[styles.foot, { paddingBottom: 16 + insets.bottom }]}>
        <Button label={s.track} onPress={onTrack} />
        <Button label={s.home} variant="secondary" onPress={onHome} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.page },
  body: { paddingBottom: 24, gap: 16 },
  hero: { backgroundColor: colors.headerGreen, alignItems: 'center', paddingHorizontal: 24, paddingBottom: 32, gap: 4 },
  tick: { width: 80, height: 80, borderRadius: 40, backgroundColor: colors.turmeric, alignItems: 'center', justifyContent: 'center', marginBottom: 16 },
  title: { fontFamily: FONT.title, fontSize: 26, lineHeight: 32, color: colors.white, textAlign: 'center' },
  otherTitle: { fontSize: 16, lineHeight: 22, color: colors.onGreenSoft, textAlign: 'center' },
  arrive: { marginTop: 18, backgroundColor: colors.headerChip, borderRadius: 16, paddingHorizontal: 24, paddingVertical: 12, alignItems: 'center' },
  arriveKicker: { fontSize: 12, lineHeight: 16, color: colors.onGreenSoft },
  arriveBig: { fontFamily: FONT.title, fontSize: 22, lineHeight: 28, color: colors.white },
  arriveOther: { fontSize: 14, lineHeight: 20, color: colors.onGreenSoft },
  card: { marginHorizontal: 16, backgroundColor: colors.white, borderRadius: radii.surface, borderWidth: 1, borderColor: colors.divider, padding: 16, gap: 10 },
  cardHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 2 },
  orderNo: { fontFamily: FONT.title, fontSize: 17, lineHeight: 22 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 },
  key: { fontSize: 13, lineHeight: 19, color: colors.textMuted },
  val: { fontSize: 13, lineHeight: 19, color: colors.text, textAlign: 'right' },
  flexVal: { flex: 1 },
  payVal: { flexDirection: 'row', alignItems: 'baseline', flexShrink: 1, flexWrap: 'wrap', justifyContent: 'flex-end' },
  payAmt: { fontFamily: FONT.title, fontSize: 15, lineHeight: 20 },
  payBy: { fontFamily: FONT.title, fontSize: 14, lineHeight: 20 },
  note: { marginHorizontal: 16, flexDirection: 'row', gap: 12, backgroundColor: colors.cream, borderRadius: 14, padding: 14 },
  noteText: { flex: 1, gap: 4 },
  noteLine: { fontSize: 13, lineHeight: 20, color: colors.text },
  foot: { paddingHorizontal: 16, paddingTop: 12, gap: 10 },
});
