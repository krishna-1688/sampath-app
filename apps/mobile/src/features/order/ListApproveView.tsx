import { ScrollView, StyleSheet, View } from 'react-native';
import { colors, radii, rupees, shadows, t, type Lang } from '@sampath/shared';
import type { OrderDetail } from '@sampath/api';
import { BottomBar } from '../../ui/BottomBar';
import { Header } from '../../ui/Header';
import { AppText, FONT } from '../../ui/Text';
import { Button } from '../../ui/Button';
import { Icon } from '../../ui/Icon';
import { slotLabelText } from '../checkout/SlotSheet';

export interface ListApproveViewProps {
  lang: Lang;
  order: OrderDetail['order'];
  today: string;
  onCall: (phone: string) => void;
  onApprove?: () => void;
  approving: boolean;
  approveNote?: string | null;
  onBack?: () => void;
}

/** Design 22: the shop has billed the photo list; the customer approves before anything is picked. */
export function ListApproveView({ lang, order: o, today, onCall, onApprove, approving, approveNote, onBack }: ListApproveViewProps) {
  const all = t(lang);
  const s = all.orderPage;
  const other: Lang = lang === 'ta' ? 'en' : 'ta';
  const total = rupees(o.final_total!);
  const arrives = o.slot_day && o.slot_part ? slotLabelText({ day: o.slot_day, part: o.slot_part }, today, lang) : '—';
  const fee = o.fee == null ? '—' : o.fee === 0 ? all.cartPage.free : rupees(o.fee);
  const facts: [string, string][] = [[s.factDelivery, fee], [s.factArrives, arrives], [s.factPay, s.atTheDoor]];
  return (
    <View style={styles.page}>
      <Header safeTop title={s.listReady} subtitle={s.title.replace('{n}', String(o.id))} onBack={onBack} backLabel={all.shell.back} />
      <ScrollView contentContainerStyle={styles.body}>
        <View style={styles.hero}>
          <AppText style={styles.kicker}>{s.billAmount}</AppText>
          <View style={styles.amountRow}>
            <AppText style={styles.amount}>{total}</AppText>
            {o.bill_no ? <AppText style={styles.billNo}>{s.listBillNo.replace('{no}', o.bill_no)}</AppText> : null}
          </View>
          <AppText style={styles.other}>{t(other).orderPage.billFor}</AppText>
          <View style={styles.facts}>
            {facts.map(([k, v]) => (
              <View key={k} style={styles.fact}>
                <AppText style={styles.factKey}>{k}</AppText>
                <AppText style={styles.factVal} numberOfLines={2}>{v}</AppText>
              </View>
            ))}
          </View>
        </View>

        {o.shop_note ? (
          <View style={styles.note}>
            <View style={styles.noteHead}>
              <View style={styles.noteBadge}><AppText style={styles.noteBadgeText}>S</AppText></View>
              <AppText style={styles.sec}>{s.listShopNote}</AppText>
            </View>
            <AppText style={styles.noteText}>{o.shop_note}</AppText>
          </View>
        ) : null}

        <View style={styles.card}>
          <AppText style={styles.sec}>{s.whatYouSent}</AppText>
          {o.item_count ? <AppText style={styles.small}>{s.listItems.replace('{n}', String(o.item_count))}</AppText> : null}
          {o.list_note ? <AppText style={styles.quote}>{o.list_note}</AppText> : null}
        </View>

        <View style={styles.help}>
          <Icon name="list" size={18} color={colors.textMuted} />
          <AppText style={[styles.small, styles.flex]}>{s.listApproveHelp}</AppText>
        </View>
        {o.shop_phone ? (
          <Button variant="secondary" icon="phone" label={s.changeCall} onPress={() => onCall(o.shop_phone!)} />
        ) : null}
        {approveNote ? <AppText variant="bodyStrong" color={colors.kumkum}>{approveNote}</AppText> : null}
      </ScrollView>
      {onApprove ? (
        <BottomBar style={styles.foot}>
          <View>
            <AppText style={styles.small}>{s.billAmountShort}</AppText>
            <AppText style={styles.footAmt}>{total}</AppText>
          </View>
          <Button label={approving ? s.listApproving : s.listApprove} onPress={onApprove} disabled={approving} style={styles.flex} />
        </BottomBar>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.page },
  flex: { flex: 1 },
  body: { padding: 16, gap: 14, paddingBottom: 24 },
  hero: { backgroundColor: colors.headerGreen, borderRadius: radii.surface, padding: 16, gap: 4 },
  kicker: { fontFamily: FONT.title, fontSize: 12, lineHeight: 17, letterSpacing: 1, color: colors.turmeric },
  amountRow: { flexDirection: 'row', alignItems: 'baseline', gap: 10, flexWrap: 'wrap' },
  amount: { fontFamily: FONT.title, fontSize: 34, lineHeight: 46, color: colors.white },
  billNo: { fontSize: 13, lineHeight: 18, color: colors.onGreenSoft },
  other: { fontSize: 14, lineHeight: 20, color: colors.onGreenSoft },
  facts: { flexDirection: 'row', gap: 8, marginTop: 12 },
  fact: { flex: 1, backgroundColor: colors.headerChip, borderRadius: 12, padding: 10, gap: 2 },
  factKey: { fontSize: 11, lineHeight: 15, color: colors.onGreenSoft },
  factVal: { fontFamily: FONT.title, fontSize: 14, lineHeight: 19, color: colors.white },
  note: { backgroundColor: colors.cream, borderRadius: radii.surface, borderWidth: 1, borderColor: colors.turmeric, padding: 14, gap: 8 },
  noteHead: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  noteBadge: { width: 28, height: 28, borderRadius: 14, backgroundColor: colors.turmeric, alignItems: 'center', justifyContent: 'center' },
  noteBadgeText: { fontFamily: FONT.title, fontSize: 13, lineHeight: 18, color: colors.text },
  noteText: { fontSize: 14, lineHeight: 21, color: colors.text },
  card: { backgroundColor: colors.white, borderRadius: radii.surface, boxShadow: shadows.card, padding: 16, gap: 8 },
  sec: { fontFamily: FONT.title, fontSize: 17, lineHeight: 23 },
  small: { fontSize: 13, lineHeight: 19, color: colors.textMuted },
  quote: { fontSize: 14, lineHeight: 20, color: colors.text, fontStyle: 'italic' },
  help: { flexDirection: 'row', gap: 10, paddingHorizontal: 4 },
  foot: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  footAmt: { fontFamily: FONT.title, fontSize: 19, lineHeight: 26 },
});
