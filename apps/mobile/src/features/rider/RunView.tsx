import { Pressable, ScrollView, StyleSheet, View, StatusBar } from 'react-native';
import { kmText, canEndRun, colors, crateCount, nextStop, radii, rupees, shadows, t, tags, tap, totalKm, type Lang, type RiderRun, type RunStop } from '@sampath/shared';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BottomBar } from '../../ui/BottomBar';
import { EmptyState } from '../../ui/EmptyState';
import { Skeleton } from '../../ui/Skeleton';
import { AppText, FONT } from '../../ui/Text';
import { Icon } from '../../ui/Icon';
import { Button } from '../../ui/Button';
import type { Sharing } from './shareLocation';

export interface RunViewProps {
  lang: Lang;
  run: RiderRun | null;
  dateLabel: string;
  stale: boolean;
  loading: boolean;
  error: boolean;
  loadFailed: boolean;
  /** Rider actions saved on the phone and not yet sent. */
  waiting?: number;
  /** Orders whose saved payment or failed delivery the server refused after the rider had left the screen. */
  refusedOrders?: number[];
  onDismissRefused?: () => void;
  /** D-037: whether this phone shares its place with the shop and the customers. */
  sharing?: Sharing;
  onShare?: () => void;
  onLoadAll: () => void;
  onLoadOne: (orderId: number) => void;
  onOpenStop: (orderId: number) => void;
  onEnd: () => void;
  onRetry: () => void;
}

export function RunView(p: RunViewProps) {
  const s = t(p.lang).riderRun;
  const orders = p.run?.orders ?? [];
  const next = nextStop(orders);
  const nextNo = next ? orders.indexOf(next) + 1 : 0;
  const crates = crateCount(orders);
  const endOk = canEndRun(orders);
  const insets = useSafeAreaInsets();

  const payTag = (o: RunStop) => {
    const paid = o.status === 'delivered';
    const upi = paid ? o.paid_upi > 0 : o.pay_mode === 'upi';
    return { text: paid ? (upi ? s.upiPaid : s.cashPaid) : upi ? s.upi : s.cash, color: upi ? colors.shopGreen : tags.swapped.fg };
  };

  return (
    <View style={styles.screen}>
      <StatusBar barStyle="light-content" />
      <View style={[styles.header, { paddingTop: insets.top + 12 }]}>
        <View style={styles.headerTop}>
          <View>
            <AppText style={styles.brand}>{s.brand}</AppText>
            <AppText style={styles.title} accessibilityRole="header">{s.title}</AppText>
          </View>
          <AppText variant="body" color={colors.chipBorder}>{p.dateLabel}</AppText>
        </View>
        <View style={styles.totals}>
          <Total value={`${p.run?.delivered ?? 0} / ${orders.length}`} label={s.delivered} />
          <Total value={rupees(p.run?.collected ?? 0)} label={s.collected} />
          <Total value={rupees(p.run?.to_collect ?? 0)} label={s.toCollect} />
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.body}>
        {p.refusedOrders?.length ? (
          <View style={styles.center}>
            <AppText variant="bodyStrong" color={colors.kumkum} accessibilityRole="alert">{s.refused.replace('{orders}', p.refusedOrders.map((n) => `#${n}`).join(', '))}</AppText>
            <Button label={s.refusedOk} variant="secondary" onPress={() => p.onDismissRefused?.()} />
          </View>
        ) : null}
        {p.waiting ? <AppText variant="bodyStrong" color={colors.kumkum} style={styles.note}>{s.waiting.replace('{n}', String(p.waiting))}</AppText> : null}
        {p.sharing === 'on' && orders.some((o) => o.status === 'out') ? (
          <View style={styles.share}><Icon name="locate" size={18} color={colors.shopGreen} /><AppText variant="small" style={styles.flex}>{s.sharingOn}</AppText></View>
        ) : null}
        {(p.sharing === 'denied' || p.sharing === 'error') && orders.some((o) => o.status === 'out') ? (
          <View style={styles.shareOff}>
            <AppText variant="bodyStrong" color={colors.kumkum}>{s.sharingOff}</AppText>
            <Button label={s.turnOn} variant="secondary" onPress={() => p.onShare?.()} />
          </View>
        ) : null}
        {p.stale ? <AppText variant="bodyStrong" color={tags.swapped.fg} style={styles.note}>{s.offline}</AppText> : null}
        {p.error ? (
          <View style={styles.center}>
            <AppText variant="bodyStrong">{s.error}</AppText>
            <Button label={s.retry} onPress={p.onRetry} variant="secondary" />
          </View>
        ) : null}
        {!p.error && !p.loading && orders.length === 0 ? <EmptyState icon="truck" title={s.empty} /> : null}
        {p.loading && orders.length === 0 && !p.error ? <Skeleton rows={4} rowHeight={84} /> : null}

        {orders.length > 0 ? (
          <>
            <View style={styles.banner}>
              {crates.all ? <Icon name="check" size={18} color={colors.shopGreen} strokeWidth={2.6} /> : null}
              <AppText style={styles.bannerText}>
                {crates.all ? s.allLoaded.replace('{n}', String(crates.total)) : s.someLoaded.replace('{loaded}', String(crates.loaded)).replace('{total}', String(crates.total))}
              </AppText>
              {!crates.all ? <Pressable accessibilityRole="button" accessibilityLabel={s.loadAll} onPress={p.onLoadAll} style={styles.bannerBtn}><AppText variant="bodyStrong" color={colors.shopGreen}>{s.loadAll}</AppText></Pressable> : null}
            </View>
            {p.loadFailed ? <AppText variant="bodyStrong" color={colors.kumkum}>{s.loadFailed}</AppText> : null}

            <View style={styles.listHead}>
              <AppText style={[styles.sec, styles.flex]}>{s.stops}</AppText>
              <AppText variant="small" color={colors.textMuted}>{s.totalKm.replace('{km}', String(totalKm(orders)))}</AppText>
            </View>

            <View style={styles.card}>
              {orders.map((o, i) => {
                const done = o.status === 'delivered' || o.status === 'returned';
                const isNext = next?.order_id === o.order_id;
                const tag = payTag(o);
                return (
                  <Pressable key={o.order_id} accessibilityRole="button" accessibilityLabel={`${o.name ?? ''} ${o.village ?? ''}`.trim()} onPress={() => p.onOpenStop(o.order_id)}
                    style={[styles.stop, i > 0 && styles.stopSep, isNext && styles.stopNext, done && styles.stopDone]}>
                    <View style={[styles.num, done ? styles.numDone : isNext ? styles.numNext : null]}>
                      {done ? <Icon name="check" size={18} color={colors.shopGreen} strokeWidth={2.4} /> : <AppText variant="bodyStrong" color={isNext ? colors.white : colors.text}>{String(i + 1)}</AppText>}
                    </View>
                    <View style={styles.flex}>
                      <View style={styles.nameRow}>
                        <AppText variant="bodyStrong">{o.name || o.phone || ''}</AppText>
                        {isNext ? <View style={styles.nextTag}><AppText variant="caption" color={colors.text}>{s.next}</AppText></View> : null}
                      </View>
                      <AppText variant="small" color={colors.textMuted}>
                        {[o.village, o.status === 'delivered' ? s.doneLabel : o.status === 'returned' ? s.returnedLabel : o.landmark, !done && o.km != null ? `${kmText(o.km)} km` : null].filter(Boolean).join(' · ')}
                      </AppText>
                    </View>
                    <View style={styles.amt}>
                      <AppText variant="bodyStrong">{rupees(o.status === 'delivered' ? o.paid_upi + o.paid_cash : o.total)}</AppText>
                      <AppText variant="caption" color={tag.color}>{tag.text}</AppText>
                      {o.status === 'billed' ? (
                        <Pressable accessibilityRole="button" accessibilityLabel={`${s.load} ${o.name ?? ''}`.trim()} onPress={() => p.onLoadOne(o.order_id)} style={styles.loadBtn}><AppText variant="caption" color={colors.shopGreen}>{s.load}</AppText></Pressable>
                      ) : null}
                    </View>
                  </Pressable>
                );
              })}
            </View>
          </>
        ) : null}
      </ScrollView>

      <BottomBar style={styles.bottom}>
        <Pressable accessibilityRole="button" accessibilityLabel={s.endRun} accessibilityState={{ disabled: !endOk }} disabled={!endOk} onPress={p.onEnd} style={[styles.end, !endOk && styles.endOff]}>
          <AppText style={styles.endText} numberOfLines={2}>{s.endRun}</AppText>
        </Pressable>
        {next ? <View style={styles.flex2}><Button label={s.goTo.replace('{n}', String(nextNo))} onPress={() => p.onOpenStop(next.order_id)} /></View> : null}
      </BottomBar>
    </View>
  );
}

function Total({ value, label }: { value: string; label: string }) {
  return (
    <View style={styles.total}>
      <AppText style={styles.totalValue} numberOfLines={1} adjustsFontSizeToFit>{value}</AppText>
      <AppText style={styles.totalLabel} numberOfLines={2}>{label}</AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  share: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderRadius: radii.image, backgroundColor: colors.shopGreenTint },
  shareOff: { gap: 10, padding: 14, borderRadius: radii.surface, backgroundColor: colors.white, boxShadow: shadows.card },
  screen: { flex: 1, backgroundColor: colors.page },
  header: { backgroundColor: colors.text, paddingHorizontal: 16, paddingBottom: 18, gap: 14, borderBottomLeftRadius: 24, borderBottomRightRadius: 24 },
  brand: { fontFamily: FONT.title, fontSize: 11, lineHeight: 15, letterSpacing: 1, color: colors.turmeric },
  title: { fontFamily: FONT.title, fontSize: 21, lineHeight: 29, color: colors.white },
  totalValue: { fontFamily: FONT.title, fontSize: 18, lineHeight: 25, color: colors.white },
  totalLabel: { fontSize: 11, lineHeight: 15, color: colors.chipBorder },
  bannerText: { flex: 1, fontSize: 14, lineHeight: 20, paddingVertical: 12, color: colors.text },
  sec: { fontFamily: FONT.title, fontSize: 17, lineHeight: 23 },
  end: { flex: 1, minHeight: 52, borderRadius: radii.button, borderWidth: 1.5, borderColor: colors.shopGreen, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  endOff: { opacity: 0.4 },
  endText: { fontFamily: FONT.title, fontSize: 14, lineHeight: 19, color: colors.shopGreen, textAlign: 'center' },
  headerTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  totals: { flexDirection: 'row', gap: 8 },
  total: { flex: 1, backgroundColor: colors.riderChip, borderRadius: radii.image, paddingVertical: 8, paddingHorizontal: 10 },
  body: { padding: 16, gap: 14, paddingBottom: 24 },
  note: { textAlign: 'center' },
  center: { alignItems: 'center', gap: 10, padding: 16, textAlign: 'center' },
  banner: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingLeft: 14, paddingRight: 4, borderRadius: radii.image, backgroundColor: tags.free.bg },
  bannerBtn: { minHeight: tap.min, paddingHorizontal: 14, justifyContent: 'center' },
  listHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', paddingHorizontal: 4 },
  card: { backgroundColor: colors.white, borderRadius: radii.surface, overflow: 'hidden', boxShadow: shadows.card },
  stop: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: 14, minHeight: 72 },
  stopSep: { borderTopWidth: 1, borderTopColor: colors.border },
  stopNext: { backgroundColor: colors.shopGreenTint, borderTopWidth: 2, borderBottomWidth: 2, borderColor: colors.shopGreen },
  stopDone: { opacity: 0.6 },
  num: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.chipBg },
  numDone: { backgroundColor: tags.free.bg },
  numNext: { backgroundColor: colors.shopGreen },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  nextTag: { backgroundColor: colors.turmeric, borderRadius: radii.tag, paddingHorizontal: 6, paddingVertical: 2 },
  amt: { alignItems: 'flex-end' },
  loadBtn: { minHeight: tap.min, minWidth: tap.min, alignItems: 'center', justifyContent: 'center' },
  bottom: { flexDirection: 'row' },
  flex: { flex: 1 },
  flex2: { flex: 2 },
});
