import type { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { buildTimeline, colors, orderChip, radii, rupees, shadows, t, tags, tap, type CustomerStep, type Lang, type OrderStatus } from '@sampath/shared';
import type { OrderDetail } from '@sampath/api';
import { EmptyState } from '../../ui/EmptyState';
import { Header } from '../../ui/Header';
import { Skeleton } from '../../ui/Skeleton';
import { AppText, FONT } from '../../ui/Text';
import { Button } from '../../ui/Button';
import { Icon } from '../../ui/Icon';
import { Timeline, hhmm } from './Timeline';
import { slotLabelText } from '../checkout/SlotSheet';
import { ListApproveView } from './ListApproveView';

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
  /** Design 17: "See full bill" (design 18). */
  onBill?: () => void;
  onBack?: () => void;
  /** D-037: the live map; shown only while the order is out. */
  riderMap?: ReactNode;
}

const SLOT_END = { morning: '1 PM', evening: '7 PM' } as const;
const istDay = (iso: string) => new Date(new Date(iso).getTime() + 330 * 60_000).toISOString().slice(0, 10);
const addDays = (ymd: string, n: number) => new Date(new Date(`${ymd}T00:00:00Z`).getTime() + n * 86_400_000).toISOString().slice(0, 10);

export function OrderStatusView({ lang, detail, error, today, onRetry, onCall, onEdit, onAnswer, answering = [], answerNote, onApprove, approving = false, approveNote, onBill, onBack, riderMap }: OrderStatusViewProps) {
  const all = t(lang);
  const s = all.orderPage;
  if (!detail) {
    return (
      <View style={styles.screen}>
        <Header safeTop title={all.ordersPage.title} onBack={onBack} backLabel={all.shell.back} />
        {error ? <EmptyState icon="list" title={s.error} actionLabel={s.retry} onAction={onRetry} /> : <View style={styles.wait}><Skeleton rows={4} rowHeight={120} /></View>}
      </View>
    );
  }
  const o = detail.order;
  if (o.kind === 'list' && o.status === 'priced' && o.final_total !== null) {
    return <ListApproveView lang={lang} order={o} today={today} onCall={onCall} onApprove={onApprove} approving={approving} approveNote={approveNote} onBack={onBack} />;
  }
  const status = o.status as OrderStatus;
  const timeline = buildTimeline(status, detail.events);
  const beforePicking = o.status === 'placed' || o.status === 'list_received' || o.status === 'priced';
  const picking = o.status === 'picking' || o.status === 'packed' || o.status === 'billed';
  const terminal = o.status === 'cancelled' || o.status === 'returned';
  const name = (i: OrderDetail['items'][number]) => (lang === 'ta' ? i.name_ta : i.name_en);
  const chip = orderChip(status);
  const chipLabel = (all.ordersPage.chip as Record<string, string>)[chip.key];
  const dayWord = (ymd: string) => (ymd === today ? all.slotSheet.today : ymd === addDays(today, 1) ? all.slotSheet.tomorrow : ymd);

  const placedDay = istDay(o.created_at);
  const headSub = [detail.items.length ? s.itemCount.replace('{n}', String(detail.items.length)) : null,
    s.placedAt.replace('{day}', dayWord(placedDay)).replace('{time}', hhmm(o.created_at))].filter(Boolean).join(' · ');

  let hero: string | null = null;
  if (o.status === 'delivered') hero = s.deliveredHero;
  else if (!terminal && o.slot_day && o.slot_part) {
    hero = o.slot_day === today ? s.arrivingToday.replace('{time}', SLOT_END[o.slot_part])
      : s.arrivingOn.replace('{day}', dayWord(o.slot_day)).replace('{time}', SLOT_END[o.slot_part]);
  }

  const details: Partial<Record<CustomerStep, string>> = {};
  if (o.slot_day && o.slot_part) details.placed = slotLabelText({ day: o.slot_day, part: o.slot_part }, today, lang);
  if (o.bill_no) details.packed = s.billNo.replace('{no}', o.bill_no);
  if (o.rider_name && (o.status === 'out' || o.status === 'delivered')) details.out = s.withRider.replace('{name}', o.rider_name);
  if (!terminal && o.status !== 'delivered') details.delivered = s.payThenRate;

  const other: Lang = lang === 'ta' ? 'en' : 'ta';
  const live = detail.items.filter((i) => i.line_status !== 'missing');
  const pickedN = live.filter((i) => (i.picked_qty ?? 0) > 0).length;
  const missingN = detail.items.length - live.length;
  const totalN = detail.items.length;
  const pickStart = detail.events.find((e) => e.status === 'picking')?.at ?? null;
  const billed = o.kind !== 'list' || o.status !== 'priced';
  const finalTotal = o.final_total;
  const showBill = billed && finalTotal != null && !terminal && o.status !== 'placed' && o.status !== 'picking';
  const swaps = detail.items.filter((i) => i.line_status === 'swapped' && (lang === 'ta' ? i.swap_name_ta : i.swap_name_en));

  const itemsCard = (
        <View style={styles.card}>
          <View style={styles.rowBetween}>
            <AppText accessibilityRole="header" style={styles.sec}>{s.itemsTitle}</AppText>
            {o.status === 'picking' ? <AppText style={styles.note}>{s.updates}</AppText> : null}
          </View>
          {detail.items.map((i) => {
            const state = i.line_status === 'missing' ? s.outOfStock : i.picked_qty && i.picked_qty > 0 ? s.picked : null;
            return (
              <View key={i.variant_id} style={styles.line} accessible accessibilityLabel={state ? `${name(i)}, ${state}` : name(i)}>
                <View style={styles.flex}>
                  <AppText style={styles.itemName}>{name(i)}</AppText>
                  <AppText style={styles.note}>{`${other === 'ta' ? i.name_ta : i.name_en} · ${i.size} × ${i.qty}`}</AppText>
                  {i.line_status === 'swapped' && (lang === 'ta' ? i.swap_name_ta : i.swap_name_en) ? <AppText variant="small" color={colors.textMuted}>{s.swapped.replace('{name}', (lang === 'ta' ? i.swap_name_ta : i.swap_name_en)!)}</AppText> : null}
                  {i.line_status === 'waiting_customer' ? <AppText style={styles.waiting}>{s.waiting}</AppText> : null}
                  {i.line_status === 'swap_wanted' ? <AppText variant="small" color={colors.textMuted}>{s.swapWanted}</AppText> : null}
                  {i.line_status === 'waiting_customer' && onAnswer ? (
                    <View style={styles.answers}>
                      <Button label={s.takeSimilar} variant="secondary" disabled={answering.includes(i.variant_id)} onPress={() => onAnswer(i.variant_id, 'similar')} />
                      <Button label={s.removeIt} variant="secondary" disabled={answering.includes(i.variant_id)} onPress={() => onAnswer(i.variant_id, 'remove')} />
                    </View>
                  ) : null}
                </View>
                {state ? (
                  <View style={[styles.pill, i.line_status === 'missing' ? styles.pillBad : styles.pillGood]}>
                    {i.line_status !== 'missing' ? <Icon name="check" size={12} color={colors.shopGreen} strokeWidth={2.8} /> : null}
                    <AppText style={[styles.pillText, { color: i.line_status === 'missing' ? colors.kumkum : colors.shopGreen }]}>{state}</AppText>
                  </View>
                ) : null}
              </View>
            );
          })}
        </View>
  );

  return (
    <View style={styles.screen}>
      <Header safeTop title={s.title.replace('{n}', String(o.id))} subtitle={headSub} onBack={onBack} backLabel={all.shell.back} right={o.shop_phone ? (
        <Pressable accessibilityRole="link" accessibilityLabel={s.shop} onPress={() => onCall(o.shop_phone!)} style={styles.shop}>
          <Icon name="phone" size={18} color={colors.shopGreen} />
          <AppText style={styles.link}>{s.shop}</AppText>
        </Pressable>
      ) : null} />
      <ScrollView contentContainerStyle={styles.body}>
        <View style={styles.hero}>
          <AppText style={styles.kicker}>{chipLabel}</AppText>
          {o.status === 'picking' ? (
            <>
              <AppText style={styles.heroBig}>{o.packed_by ? s.pickingBy.replace('{name}', o.packed_by) : s.pickingHero}</AppText>
              <AppText style={styles.heroOther}>{t(other).orderPage.pickingHero}</AppText>
              {totalN > 0 ? (
                <>
                  <View style={styles.countRow}>
                    <AppText style={styles.count}>{s.pickedOf.replace('{n}', String(pickedN)).replace('{total}', String(totalN))}</AppText>
                    {missingN > 0 ? <AppText style={styles.countMuted}>{s.missingCount.replace('{n}', String(missingN))}</AppText> : null}
                  </View>
                  <View style={styles.pickBar}>
                    <View style={[styles.pickDone, { flex: pickedN }]} />
                    <View style={[styles.pickMissing, { flex: missingN }]} />
                    <View style={{ flex: Math.max(0, totalN - pickedN - missingN) }} />
                  </View>
                </>
              ) : null}
              <AppText style={styles.heroSmall}>{[pickStart ? s.startedAt.replace('{time}', hhmm(pickStart)) : null, hero].filter(Boolean).join(' · ')}</AppText>
            </>
          ) : hero ? <AppText style={styles.heroBig}>{hero}</AppText> : null}
          {o.status === 'out' && o.rider_name ? (
            <View style={styles.rider}>
              <View style={styles.avatar}><AppText style={styles.avatarText}>{o.rider_name.trim().charAt(0).toUpperCase()}</AppText></View>
              <View style={styles.flex}>
                <AppText style={styles.riderName}>{o.rider_name}</AppText>
                <AppText style={styles.riderSub}>{s.rider.replace('{name}', o.rider_name)}</AppText>
              </View>
              {o.rider_phone ? (
                <Pressable accessibilityRole="button" accessibilityLabel={s.callRider} onPress={() => onCall(o.rider_phone!)} style={styles.call}>
                  <Icon name="phone" size={16} color={colors.white} />
                  <AppText style={styles.callText}>{s.callRider}</AppText>
                </Pressable>
              ) : null}
            </View>
          ) : null}
        </View>

        {o.status === 'out' ? riderMap : null}
        {picking ? itemsCard : null}
        <View style={styles.card}>
          <AppText accessibilityRole="header" style={styles.sec}>{s.progress}</AppText>
          <Timeline lang={lang} data={timeline} details={details} />
        </View>

        {showBill ? (
          <View style={styles.card}>
            <View style={styles.rowBetween}>
              <AppText style={styles.sec}>{s.finalBill}</AppText>
              {onBill ? (
                <Pressable accessibilityRole="button" accessibilityLabel={s.seeFullBill} onPress={onBill} style={styles.linkBtn}>
                  <AppText style={styles.link}>{s.seeFullBill}</AppText>
                </Pressable>
              ) : null}
            </View>
            <View style={styles.billRow}>
              <AppText style={styles.big}>{rupees(finalTotal!)}</AppText>
              {o.est_total != null && o.est_total !== finalTotal ? <AppText style={styles.strike}>{s.estimate.replace('{amount}', rupees(o.est_total))}</AppText> : null}
            </View>
            {swaps.map((i) => (
              <View key={i.variant_id} style={styles.swap}>
                <Icon name="swap" size={18} color={colors.creamInk} />
                <AppText style={styles.swapText}>{`${name(i)} ${i.size} → ${(lang === 'ta' ? i.swap_name_ta : i.swap_name_en)!}`}</AppText>
              </View>
            ))}
            {o.status !== 'delivered' ? <AppText style={styles.small}>{s.payRider.replace('{amount}', rupees(finalTotal!))}</AppText> : null}
          </View>
        ) : null}

        {!picking ? itemsCard : null}
        {answerNote ? <AppText variant="small" color={colors.kumkum} accessibilityRole="alert">{answerNote}</AppText> : null}

        {o.village ? (
          <View style={[styles.card, styles.addr]}>
            <Icon name="pin" size={20} color={colors.textChip} />
            <AppText style={[styles.flex, styles.addrText]}>{o.village}</AppText>
          </View>
        ) : null}

        {!showBill && !terminal && (o.est_total ?? o.total) != null && !(o.kind === 'list' && o.status === 'priced') ? (
          <View style={styles.estimate}>
            <View style={styles.rowBetween}>
              <AppText style={styles.small}>{s.estimateSoFar}</AppText>
              <AppText style={styles.estAmt}>{rupees((o.est_total ?? o.total)!)}</AppText>
            </View>
            <AppText style={styles.note}>{s.estimateHelp}</AppText>
          </View>
        ) : null}
        {beforePicking ? (
          <View style={styles.card}>
            <AppText style={styles.small}>{s.editNote}</AppText>
            <Button label={o.kind === 'list' ? t(lang).editOrder.cancel : s.edit} variant="secondary" onPress={onEdit} />
          </View>
        ) : null}
        {picking && o.shop_phone ? (
          <View style={styles.card}>
            <View style={styles.lockRow}>
              <Icon name="shield" size={18} color={colors.textMuted} />
              <AppText style={[styles.small, styles.flex]}>{s.pickingNote}</AppText>
            </View>
            <Button label={s.callShop} variant="secondary" onPress={() => onCall(o.shop_phone!)} />
          </View>
        ) : null}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.page },
  flex: { flex: 1 },
  shop: { minHeight: tap.min, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, borderRadius: radii.chip, backgroundColor: colors.shopGreenTint },
  link: { fontFamily: FONT.title, fontSize: 14, lineHeight: 19, color: colors.shopGreen },
  linkBtn: { minHeight: tap.min, justifyContent: 'center' },
  wait: { padding: 16 },
  body: { padding: 16, gap: 14, paddingBottom: 40 },
  hero: { backgroundColor: colors.headerGreen, borderRadius: radii.surface, padding: 18, gap: 4, boxShadow: shadows.float },
  kicker: { fontFamily: FONT.title, fontSize: 12, lineHeight: 17, letterSpacing: 1, color: colors.turmeric },
  heroOther: { fontSize: 14, lineHeight: 20, color: colors.onGreenSoft },
  countRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginTop: 12 },
  count: { fontFamily: FONT.title, fontSize: 16, lineHeight: 22, color: colors.white },
  countMuted: { fontSize: 13, lineHeight: 18, color: colors.onGreenSoft },
  pickBar: { flexDirection: 'row', height: 8, borderRadius: 4, overflow: 'hidden', backgroundColor: colors.headerChip, marginTop: 8 },
  pickDone: { backgroundColor: colors.turmeric },
  pickMissing: { backgroundColor: tags.full.bg },
  heroSmall: { fontSize: 12, lineHeight: 17, color: colors.onGreenSoft, marginTop: 8 },
  heroBig: { fontFamily: FONT.title, fontSize: 24, lineHeight: 33, color: colors.white },
  rider: { marginTop: 12, backgroundColor: colors.white, borderRadius: 14, padding: 12, flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatar: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.shopGreenTint, alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontFamily: FONT.title, fontSize: 17, lineHeight: 23, color: colors.shopGreen },
  riderName: { fontFamily: FONT.title, fontSize: 15, lineHeight: 21 },
  riderSub: { fontSize: 12, lineHeight: 16, color: colors.textMuted },
  call: { minHeight: tap.min, paddingHorizontal: 16, borderRadius: radii.buttonSecondary, backgroundColor: colors.shopGreen, flexDirection: 'row', alignItems: 'center', gap: 6 },
  callText: { fontFamily: FONT.title, fontSize: 14, lineHeight: 19, color: colors.white },
  card: { backgroundColor: colors.white, borderRadius: radii.surface, padding: 16, gap: 12, boxShadow: shadows.card },
  sec: { fontFamily: FONT.title, fontSize: 17, lineHeight: 23 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  billRow: { flexDirection: 'row', alignItems: 'baseline', gap: 10 },
  big: { fontFamily: FONT.title, fontSize: 28, lineHeight: 38 },
  strike: { fontSize: 13, lineHeight: 18, color: colors.textMuted, textDecorationLine: 'line-through' },
  swap: { flexDirection: 'row', gap: 10, backgroundColor: colors.cream, borderRadius: 12, padding: 12 },
  swapText: { flex: 1, fontSize: 13, lineHeight: 19, color: colors.text },
  small: { fontSize: 13, lineHeight: 19, color: colors.textMuted },
  line: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  itemName: { fontSize: 14, lineHeight: 20 },
  total: { fontFamily: FONT.title, fontSize: 17, lineHeight: 23, textAlign: 'right' },
  answers: { gap: 8, marginTop: 8, backgroundColor: colors.cream, borderRadius: 12, padding: 10 },
  waiting: { fontSize: 13, lineHeight: 18, color: colors.creamInk, fontFamily: FONT.bodyStrong, marginTop: 4 },
  addr: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  addrText: { fontSize: 14, lineHeight: 20 },
  note: { fontSize: 12, lineHeight: 17, color: colors.textMuted },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 4, borderRadius: 14, paddingHorizontal: 10, paddingVertical: 5 },
  pillGood: { backgroundColor: colors.shopGreenTint },
  pillBad: { backgroundColor: tags.full.bg },
  pillText: { fontFamily: FONT.title, fontSize: 12, lineHeight: 17 },
  estimate: { paddingHorizontal: 4, gap: 8 },
  estAmt: { fontFamily: FONT.title, fontSize: 18, lineHeight: 25 },
  lockRow: { flexDirection: 'row', gap: 10 },
});
