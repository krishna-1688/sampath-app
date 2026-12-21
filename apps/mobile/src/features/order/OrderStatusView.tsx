import { ScrollView, StyleSheet, View } from 'react-native';
import { buildTimeline, colors, radii, rupees, t, type Lang, type OrderStatus } from '@sampath/shared';
import type { OrderDetail } from '@sampath/api';
import { AppText } from '../../ui/Text';
import { Button } from '../../ui/Button';
import { Timeline } from './Timeline';
import { slotLabelText } from '../checkout/SlotSheet';

export interface OrderStatusViewProps {
  lang: Lang;
  detail: OrderDetail | null;
  error: boolean;
  today: string;
  onRetry: () => void;
  onCall: (phone: string) => void;
  onEdit: () => void;
  /** Design 17: the customer answers a waiting line. Without it no buttons show. */
  onAnswer?: (variantId: string, choice: 'similar' | 'remove') => void;
  answering?: string[];
  answerNote?: string | null;
  /** Design 22: approve a priced list. Without it no button shows. */
  onApprove?: () => void;
  approving?: boolean;
  approveNote?: string | null;
}

export function OrderStatusView({ lang, detail, error, today, onRetry, onCall, onEdit, onAnswer, answering = [], answerNote, onApprove, approving = false, approveNote }: OrderStatusViewProps) {
  const s = t(lang).orderPage;
  if (!detail) {
    return (
      <View style={styles.center}>
        {error ? <><AppText variant="body">{s.error}</AppText><Button label={s.retry} onPress={onRetry} /></> : null}
      </View>
    );
  }
  const o = detail.order;
  const timeline = buildTimeline(o.status as OrderStatus, detail.events);
  const beforePicking = o.status === 'placed' || o.status === 'list_received' || o.status === 'priced';
  const picking = o.status === 'picking' || o.status === 'packed' || o.status === 'billed';
  const name = (i: OrderDetail['items'][number]) => (lang === 'ta' ? i.name_ta : i.name_en);
  return (
    <ScrollView contentContainerStyle={styles.screen}>
      <AppText variant="title" accessibilityRole="header">{s.title.replace('{n}', String(o.id))}</AppText>
      {o.slot_day && o.slot_part ? <AppText variant="body" color={colors.textMuted}>{`${s.arrives} ${slotLabelText({ day: o.slot_day, part: o.slot_part }, today, lang)}`}</AppText> : null}
      <Timeline lang={lang} data={timeline} />
      {o.status === 'out' && o.rider_name ? (
        <View style={styles.card}>
          <AppText variant="bodyStrong">{s.rider.replace('{name}', o.rider_name)}</AppText>
          {o.rider_phone ? <Button label={s.callRider} onPress={() => onCall(o.rider_phone!)} /> : null}
        </View>
      ) : null}
      {o.kind === 'list' && o.status === 'priced' && o.final_total !== null ? (
        <View style={styles.card}>
          <AppText variant="section">{s.listReady}</AppText>
          <AppText variant="title">{rupees(o.final_total)}</AppText>
          {o.bill_no ? <AppText variant="body">{s.listBillNo.replace('{no}', o.bill_no)}</AppText> : null}
          {o.item_count ? <AppText variant="body">{s.listItems.replace('{n}', String(o.item_count))}</AppText> : null}
          {o.shop_note ? <><AppText variant="bodyStrong">{s.listShopNote}</AppText><AppText variant="body">{o.shop_note}</AppText></> : null}
          <AppText variant="small" color={colors.textMuted}>{s.listApproveHelp}</AppText>
          {onApprove ? <Button label={approving ? s.listApproving : s.listApprove} onPress={onApprove} disabled={approving} /> : null}
          {approveNote ? <AppText variant="bodyStrong" color={colors.kumkum}>{approveNote}</AppText> : null}
        </View>
      ) : null}
      <AppText variant="section" accessibilityRole="header">{s.itemsTitle}</AppText>
      <View style={styles.card}>
        {detail.items.map((i) => {
          const state = i.line_status === 'missing' ? s.outOfStock : i.picked_qty && i.picked_qty > 0 ? s.picked : null;
          return (
            <View key={i.variant_id} style={styles.line} accessible accessibilityLabel={state ? `${name(i)}, ${state}` : name(i)}>
              <View style={{ flex: 1 }}>
                <AppText variant="body">{`${name(i)} · ${i.size} × ${i.qty}`}</AppText>
                {i.line_status === 'swapped' && (lang === 'ta' ? i.swap_name_ta : i.swap_name_en) ? <AppText variant="small" color={colors.textMuted}>{s.swapped.replace('{name}', (lang === 'ta' ? i.swap_name_ta : i.swap_name_en)!)}</AppText> : null}
                {i.line_status === 'waiting_customer' ? <AppText variant="small" color={colors.kumkum}>{s.waiting}</AppText> : null}
                {i.line_status === 'swap_wanted' ? <AppText variant="small" color={colors.textMuted}>{s.swapWanted}</AppText> : null}
                {i.line_status === 'waiting_customer' && onAnswer ? (
                  <View style={styles.answers}>
                    <Button label={s.takeSimilar} disabled={answering.includes(i.variant_id)} onPress={() => onAnswer(i.variant_id, 'similar')} />
                    <Button label={s.removeIt} variant="secondary" disabled={answering.includes(i.variant_id)} onPress={() => onAnswer(i.variant_id, 'remove')} />
                  </View>
                ) : null}
              </View>
              {state ? <AppText variant="small" color={i.line_status === 'missing' ? colors.kumkum : colors.shopGreen}>{(i.line_status === 'missing' ? '✕ ' : '✓ ') + state}</AppText> : null}
            </View>
          );
        })}
        {o.total != null ? <AppText variant="price">{rupees(o.total)}</AppText> : null}
      </View>
      {answerNote ? <AppText variant="small" color={colors.kumkum} accessibilityRole="alert">{answerNote}</AppText> : null}
      {beforePicking ? (
        <>
          <AppText variant="small" color={colors.textMuted}>{s.editNote}</AppText>
          <Button label={s.edit} variant="secondary" onPress={onEdit} />
        </>
      ) : null}
      {picking && o.shop_phone ? (
        <>
          <AppText variant="small" color={colors.textMuted}>{s.pickingNote}</AppText>
          <Button label={s.callShop} variant="secondary" onPress={() => onCall(o.shop_phone!)} />
        </>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { padding: 16, gap: 14, backgroundColor: colors.page },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, padding: 24 },
  card: { backgroundColor: colors.white, borderRadius: radii.surface, padding: 14, gap: 10, borderWidth: 1, borderColor: colors.border },
  line: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  answers: { gap: 8, marginTop: 6 },
});
