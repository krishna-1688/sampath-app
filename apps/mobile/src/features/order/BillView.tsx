import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, fromPaise, orderChip, radii, rupees, t, tags, tap, toPaise, type Lang, type OrderStatus } from '@sampath/shared';
import type { OrderDetail } from '@sampath/api';
import { AppText, FONT } from '../../ui/Text';
import { Icon } from '../../ui/Icon';
import { Button } from '../../ui/Button';

export interface BillViewProps {
  lang: Lang;
  detail: OrderDetail | null;
  error: boolean;
  onRetry: () => void;
  onRepeat: () => void;
  onCall: (phone: string) => void;
  onShare?: () => void;
  onBack?: () => void;
}

const when = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' }) : '';

/** Bill (design 24). The amount to pay is always the billing software's final amount (D-007), never the sum of the lines. */
export function BillView({ lang, detail, error, onRetry, onRepeat, onCall, onShare, onBack }: BillViewProps) {
  const all = t(lang);
  const s = all.billPage;
  const insets = useSafeAreaInsets();
  if (!detail) {
    return <View style={styles.center}>{error ? <><AppText variant="body">{s.error}</AppText><Button label={s.retry} onPress={onRetry} /></> : null}</View>;
  }
  const o = detail.order;
  const billed = o.bill_no != null && o.final_total != null;
  const isList = o.kind === 'list';
  const toPay = o.final_total ?? o.est_total ?? o.total ?? 0;
  const differs = billed && o.est_total != null && o.est_total !== o.final_total;
  const paid = (o.paid_upi ?? 0) + (o.paid_cash ?? 0);
  const paidText = paid <= 0 ? null
    : (o.paid_upi ?? 0) > 0 && (o.paid_cash ?? 0) > 0 ? s.split.replace('{upi}', rupees(o.paid_upi!)).replace('{cash}', rupees(o.paid_cash!))
    : s.paid.replace('{amount}', rupees(paid)).replace('{mode}', (o.paid_upi ?? 0) > 0 ? s.upi : s.cash);
  const name = (i: OrderDetail['items'][number]) => (lang === 'ta' ? i.name_ta : i.name_en);
  const chipLabel = (all.ordersPage.chip as Record<string, string>)[orderChip(o.status as OrderStatus).key];
  const itemsTotal = billed ? o.final_total! - (o.fee ?? 0) : null;
  /** What went out: the picked count for a normal line; a swapped or missing line keeps the ordered count. */
  const sent = (i: OrderDetail['items'][number]) => (i.line_status === 'ok' ? Math.min(i.picked_qty ?? i.qty, i.qty) : i.qty);
  // Savings against MRP, only from lines that went out and only when the MRP is known.
  const saved = detail.items.filter((i) => i.line_status !== 'missing' && i.mrp != null && i.mrp > i.price)
    .reduce((sum, i) => sum + (i.mrp! - i.price) * sent(i), 0);

  return (
    <View style={styles.page}>
    <View style={[styles.top, { paddingTop: insets.top }]}>
      <View style={styles.topRow}>
        <Pressable accessibilityRole="button" accessibilityLabel={all.shell.back} onPress={onBack} style={styles.iconBtn}>
          <Icon name="back" size={22} strokeWidth={2.2} />
        </Pressable>
        <View style={styles.flex}>
          <AppText accessibilityRole="header" style={styles.title}>{billed ? s.title.replace('{no}', o.bill_no!) : s.titleEstimate.replace('{n}', String(o.id))}</AppText>
          <AppText style={styles.sub}>{`${all.orderPage.title.replace('{n}', String(o.id))} · ${chipLabel}`}</AppText>
        </View>
        {onShare ? (
          <Pressable accessibilityRole="button" accessibilityLabel={all.product.share} onPress={onShare} style={styles.iconBtn}>
            <Icon name="share" size={22} />
          </Pressable>
        ) : null}
      </View>
    </View>
    <ScrollView contentContainerStyle={styles.screen}>
      {!billed ? <View style={styles.banner}><AppText variant="body">{s.estimateBanner}</AppText></View> : null}
      {paidText ? (
        <View style={[styles.banner, styles.paid]}>
          <Icon name="check" size={20} color={colors.shopGreen} strokeWidth={2.6} />
          <AppText style={styles.paidText}>{paidText}</AppText>
        </View>
      ) : null}

      <View style={styles.card}>
        <AppText style={styles.shopName}>{s.shop}</AppText>
        <AppText variant="small" color={colors.textMuted} style={styles.center2}>{s.subtitle}</AppText>
        <View style={styles.dashed} />
        {billed ? <Row label={s.billNo} value={o.bill_no!} bold /> : null}
        {billed && o.billed_at ? <Row label={s.date} value={when(o.billed_at)} /> : null}
        {o.customer_name ? <Row label={s.customer} value={o.village ? `${o.customer_name} · ${o.village}` : o.customer_name} /> : null}
        {o.packed_by ? <Row label={s.packedBy} value={o.packed_by} /> : null}

        {isList ? (
          o.list_note ? <View style={styles.note}><AppText variant="small" color={colors.textMuted}>{s.note}</AppText><AppText variant="body">{o.list_note}</AppText></View> : null
        ) : (
          <View style={styles.table}>
            <View style={styles.tr}>
              <AppText variant="small" color={colors.textMuted} style={styles.cItem}>{s.item}</AppText>
              <AppText variant="small" color={colors.textMuted} style={styles.cNum}>{s.qty}</AppText>
              <AppText variant="small" color={colors.textMuted} style={styles.cNum}>{s.rate}</AppText>
              <AppText variant="small" color={colors.textMuted} style={styles.cNum}>{s.amount}</AppText>
            </View>
            {detail.items.map((i) => {
              const gone = i.line_status === 'missing';
              const swapName = lang === 'ta' ? i.swap_name_ta : i.swap_name_en;
              return (
                <View key={i.variant_id} style={styles.tr} accessible accessibilityLabel={gone ? `${name(i)}, ${s.missing}` : name(i)}>
                  <View style={styles.cItem}>
                    <AppText variant="body" style={gone ? styles.struck : undefined}>{`${name(i)}, ${i.size}`}</AppText>
                    {i.line_status === 'swapped' ? <View style={styles.swapTag}><AppText style={styles.swapTagText}>{s.swapped}</AppText></View> : null}
                    {i.line_status === 'swapped' && swapName ? <AppText variant="small" color={colors.textMuted}>{s.swappedNote.replace('{name}', swapName).replace('{price}', rupees(i.price))}</AppText> : null}
                  </View>
                  <AppText variant="body" style={[styles.cNum, gone && styles.struck]}>{String(sent(i))}</AppText>
                  <AppText variant="body" style={[styles.cNum, gone && styles.struck]}>{String(i.price)}</AppText>
                  <AppText variant="body" style={[styles.cNum, gone && styles.struck]}>{String(fromPaise(toPaise(i.price) * sent(i)))}</AppText>
                </View>
              );
            })}
          </View>
        )}

        {itemsTotal != null ? <Row label={s.itemsTotal} value={rupees(itemsTotal)} /> : null}
        {o.fee != null ? <Row label={s.delivery} value={o.fee === 0 ? s.free : rupees(o.fee)} /> : null}
        {differs ? <Row label={s.estimateLabel} value={`${s.estimateLabel} ${rupees(o.est_total!)}`} hideLabel /> : null}
        {differs ? <Row label={s.billAmount} value={`${s.billAmount} ${rupees(o.final_total!)}`} hideLabel /> : null}
        {!billed && o.est_total != null ? <Row label={s.estimateLabel} value={`${s.estimateLabel} ${rupees(o.est_total)}`} hideLabel /> : null}
        <View style={styles.totalRow}>
          <AppText style={styles.totalText}>{billed ? s.total : s.toPay}</AppText>
          <AppText style={styles.totalText}>{rupees(toPay)}</AppText>
        </View>
        {saved > 0 ? <View style={styles.saveBox}><AppText style={styles.saveText}>{s.saved.replace('{amount}', rupees(saved))}</AppText></View> : null}
        <AppText variant="small" color={colors.textMuted} style={styles.center2}>{s.thanks}</AppText>
      </View>

      {o.rating ? (
        <View style={styles.card}>
          <AppText style={styles.sec}>{s.rating}</AppText>
          <AppText style={styles.ratingValue}>{s.ratingValue.replace('{n}', String(o.rating.stars))}</AppText>
          {o.rating.comment ? <AppText variant="body" color={colors.textMuted}>{o.rating.comment}</AppText> : null}
        </View>
      ) : null}

      <Pressable accessibilityRole="button" accessibilityLabel={s.repeat} onPress={onRepeat} style={styles.repeat}>
        <Icon name="swap" size={20} color={colors.white} strokeWidth={2.4} />
        <AppText style={styles.repeatText}>{s.repeat}</AppText>
      </Pressable>
      {o.shop_phone ? (
        <Pressable accessibilityRole="button" accessibilityLabel={s.callShop} onPress={() => onCall(o.shop_phone!)} style={styles.callLink}>
          <AppText style={styles.callText}>{s.callShop}</AppText>
        </Pressable>
      ) : null}
    </ScrollView>
    </View>
  );
}

function Row({ label, value, bold, hideLabel }: { label: string; value: string; bold?: boolean; hideLabel?: boolean }) {
  return (
    <View style={styles.row}>
      {hideLabel ? null : <AppText variant="small" color={colors.textMuted}>{label}</AppText>}
      <AppText variant={bold ? 'bodyStrong' : 'body'} style={hideLabel ? undefined : styles.right}>{value}</AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.page },
  flex: { flex: 1 },
  top: { backgroundColor: colors.white, borderBottomWidth: 1, borderBottomColor: colors.divider },
  topRow: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 6, paddingHorizontal: 4 },
  iconBtn: { width: tap.min, height: tap.min, alignItems: 'center', justifyContent: 'center' },
  title: { fontFamily: FONT.title, fontSize: 19, lineHeight: 24 },
  sub: { fontSize: 12, lineHeight: 16, color: colors.textMuted },
  paidText: { flex: 1, fontSize: 14, lineHeight: 20, fontFamily: FONT.bodyStrong, color: colors.headerGreen },
  shopName: { fontFamily: FONT.title, fontSize: 20, lineHeight: 26, letterSpacing: 1.6, color: colors.shopGreen, textAlign: 'center' },
  dashed: { borderTopWidth: 1, borderStyle: 'dashed', borderColor: colors.chipBorder, marginVertical: 6 },
  totalText: { fontFamily: FONT.title, fontSize: 18, lineHeight: 24 },
  saveBox: { backgroundColor: tags.free.bg, borderRadius: 10, padding: 12, marginTop: 4 },
  saveText: { fontFamily: FONT.title, fontSize: 13, lineHeight: 18, color: colors.headerGreen },
  sec: { fontFamily: FONT.title, fontSize: 17, lineHeight: 22 },
  ratingValue: { fontFamily: FONT.title, fontSize: 15, lineHeight: 20, color: colors.creamInk },
  swapTag: { alignSelf: 'flex-start', backgroundColor: colors.cream, borderRadius: 4, paddingHorizontal: 6, paddingVertical: 2, marginTop: 2 },
  swapTagText: { fontFamily: FONT.title, fontSize: 10, lineHeight: 13, letterSpacing: 0.5, color: colors.creamInk },
  repeat: { minHeight: 54, borderRadius: radii.card, backgroundColor: colors.shopGreen, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 },
  repeatText: { fontFamily: FONT.title, fontSize: 17, lineHeight: 22, color: colors.white },
  callLink: { minHeight: tap.min, alignItems: 'center', justifyContent: 'center' },
  callText: { fontFamily: FONT.title, fontSize: 14, lineHeight: 19, color: colors.shopGreen },
  screen: { padding: 12, gap: 12, paddingBottom: 32 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, padding: 24 },
  center2: { textAlign: 'center' },
  banner: { backgroundColor: colors.chipBg, borderRadius: radii.surface, padding: 12, flexDirection: 'row', alignItems: 'center', gap: 10 },
  paid: { backgroundColor: colors.shopGreenTint },
  card: { backgroundColor: colors.white, borderRadius: radii.surface, padding: 16, gap: 8, borderWidth: 1, borderColor: colors.border },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  right: { textAlign: 'right', flexShrink: 1 },
  table: { gap: 6, marginVertical: 8 },
  tr: { flexDirection: 'row', gap: 6, alignItems: 'flex-start' },
  cItem: { flex: 5 },
  cNum: { flex: 2, textAlign: 'right' },
  struck: { textDecorationLine: 'line-through', color: colors.textMuted },
  note: { gap: 4, paddingVertical: 8 },
  totalRow: { flexDirection: 'row', justifyContent: 'space-between', borderTopWidth: 1, borderTopColor: colors.chipBorder, paddingTop: 8 },
});
