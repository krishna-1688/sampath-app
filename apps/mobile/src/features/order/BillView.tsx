import { ScrollView, StyleSheet, View } from 'react-native';
import { colors, radii, rupees, t, tags, type Lang } from '@sampath/shared';
import type { OrderDetail } from '@sampath/api';
import { AppText } from '../../ui/Text';
import { Button } from '../../ui/Button';

export interface BillViewProps {
  lang: Lang;
  detail: OrderDetail | null;
  error: boolean;
  onRetry: () => void;
  onRepeat: () => void;
  onCall: (phone: string) => void;
}

const when = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' }) : '';

/** Bill (design 24). The amount to pay is always the billing software's final amount (D-007), never the sum of the lines. */
export function BillView({ lang, detail, error, onRetry, onRepeat, onCall }: BillViewProps) {
  const s = t(lang).billPage;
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

  return (
    <ScrollView contentContainerStyle={styles.screen}>
      <AppText variant="title" accessibilityRole="header">{billed ? s.title.replace('{no}', o.bill_no!) : s.titleEstimate.replace('{n}', String(o.id))}</AppText>
      {!billed ? <View style={styles.banner}><AppText variant="body">{s.estimateBanner}</AppText></View> : null}
      {paidText ? <View style={[styles.banner, styles.paid]}><AppText variant="bodyStrong">{paidText}</AppText></View> : null}

      <View style={styles.card}>
        <AppText variant="section" color={colors.shopGreen} style={styles.center2}>{s.shop}</AppText>
        <AppText variant="small" color={colors.textMuted} style={styles.center2}>{s.subtitle}</AppText>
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
                    {i.line_status === 'swapped' ? <AppText variant="small" color={tags.swapped.fg}>{s.swapped}</AppText> : null}
                    {i.line_status === 'swapped' && swapName ? <AppText variant="small" color={colors.textMuted}>{s.swappedNote.replace('{name}', swapName).replace('{price}', rupees(i.price))}</AppText> : null}
                  </View>
                  <AppText variant="body" style={[styles.cNum, gone && styles.struck]}>{String(i.qty)}</AppText>
                  <AppText variant="body" style={[styles.cNum, gone && styles.struck]}>{String(i.price)}</AppText>
                  <AppText variant="body" style={[styles.cNum, gone && styles.struck]}>{String(i.price * i.qty)}</AppText>
                </View>
              );
            })}
          </View>
        )}

        {o.fee != null ? <Row label={s.delivery} value={o.fee === 0 ? s.free : rupees(o.fee)} /> : null}
        {differs ? <Row label={s.estimateLabel} value={`${s.estimateLabel} ${rupees(o.est_total!)}`} hideLabel /> : null}
        {differs ? <Row label={s.billAmount} value={`${s.billAmount} ${rupees(o.final_total!)}`} hideLabel /> : null}
        {!billed && o.est_total != null ? <Row label={s.estimateLabel} value={`${s.estimateLabel} ${rupees(o.est_total)}`} hideLabel /> : null}
        <View style={styles.totalRow}>
          <AppText variant="price">{billed ? s.total : s.toPay}</AppText>
          <AppText variant="price">{rupees(toPay)}</AppText>
        </View>
        <AppText variant="small" color={colors.textMuted} style={styles.center2}>{s.thanks}</AppText>
      </View>

      {o.rating ? (
        <View style={styles.card}>
          <AppText variant="section">{s.rating}</AppText>
          <AppText variant="bodyStrong">{s.ratingValue.replace('{n}', String(o.rating.stars))}</AppText>
          {o.rating.comment ? <AppText variant="body" color={colors.textMuted}>{o.rating.comment}</AppText> : null}
        </View>
      ) : null}

      <Button label={s.repeat} onPress={onRepeat} />
      {o.shop_phone ? <Button label={s.callShop} variant="secondary" onPress={() => onCall(o.shop_phone!)} /> : null}
    </ScrollView>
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
  screen: { padding: 12, gap: 12, backgroundColor: colors.page },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, padding: 24 },
  center2: { textAlign: 'center' },
  banner: { backgroundColor: colors.chipBg, borderRadius: radii.surface, padding: 12 },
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
