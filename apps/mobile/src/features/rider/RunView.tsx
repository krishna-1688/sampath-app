import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { canEndRun, colors, crateCount, nextStop, radii, rupees, t, tags, tap, totalKm, type Lang, type RiderRun, type RunStop } from '@sampath/shared';
import { AppText } from '../../ui/Text';
import { Button } from '../../ui/Button';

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

  const payTag = (o: RunStop) => {
    const paid = o.status === 'delivered';
    const upi = paid ? o.paid_upi > 0 : o.pay_mode === 'upi';
    return { text: paid ? (upi ? s.upiPaid : s.cashPaid) : upi ? s.upi : s.cash, color: upi ? colors.shopGreen : tags.swapped.fg };
  };

  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <View style={styles.headerTop}>
          <View>
            <AppText variant="caption" color={colors.turmeric}>{s.brand}</AppText>
            <AppText variant="title" color={colors.white} accessibilityRole="header">{s.title}</AppText>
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
        {p.waiting ? <AppText variant="bodyStrong" color={colors.kumkum} style={styles.note}>{s.waiting.replace('{n}', String(p.waiting))}</AppText> : null}
        {p.stale ? <AppText variant="bodyStrong" color={tags.swapped.fg} style={styles.note}>{s.offline}</AppText> : null}
        {p.error ? (
          <View style={styles.center}>
            <AppText variant="bodyStrong">{s.error}</AppText>
            <Button label={s.retry} onPress={p.onRetry} variant="secondary" />
          </View>
        ) : null}
        {!p.error && !p.loading && orders.length === 0 ? <AppText variant="body" color={colors.textMuted} style={styles.center}>{s.empty}</AppText> : null}

        {orders.length > 0 ? (
          <>
            <View style={styles.banner}>
              <AppText variant="body" style={styles.flex}>
                {crates.all ? s.allLoaded.replace('{n}', String(crates.total)) : s.someLoaded.replace('{loaded}', String(crates.loaded)).replace('{total}', String(crates.total))}
              </AppText>
              {!crates.all ? <Pressable accessibilityRole="button" accessibilityLabel={s.loadAll} onPress={p.onLoadAll} style={styles.bannerBtn}><AppText variant="bodyStrong" color={colors.shopGreen}>{s.loadAll}</AppText></Pressable> : null}
            </View>
            {p.loadFailed ? <AppText variant="bodyStrong" color={colors.kumkum}>{s.loadFailed}</AppText> : null}

            <View style={styles.listHead}>
              <AppText variant="section">{s.stops}</AppText>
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
                      <AppText variant="bodyStrong" color={done ? colors.shopGreen : isNext ? colors.white : colors.text}>{done ? '✓' : String(i + 1)}</AppText>
                    </View>
                    <View style={styles.flex}>
                      <View style={styles.nameRow}>
                        <AppText variant="bodyStrong">{o.name ?? ''}</AppText>
                        {isNext ? <View style={styles.nextTag}><AppText variant="caption" color={colors.text}>{s.next}</AppText></View> : null}
                      </View>
                      <AppText variant="small" color={colors.textMuted}>
                        {[o.village, o.status === 'delivered' ? s.doneLabel : o.status === 'returned' ? s.returnedLabel : o.landmark, !done && o.km != null ? `${o.km} km` : null].filter(Boolean).join(' · ')}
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

      <View style={styles.bottom}>
        <View style={styles.flex}>
          <Button label={s.endRun} onPress={p.onEnd} variant="secondary" disabled={!endOk} />
        </View>
        {next ? <View style={styles.flex2}><Button label={s.goTo.replace('{n}', String(nextNo))} onPress={() => p.onOpenStop(next.order_id)} /></View> : null}
      </View>
    </View>
  );
}

function Total({ value, label }: { value: string; label: string }) {
  return (
    <View style={styles.total}>
      <AppText variant="section" color={colors.white}>{value}</AppText>
      <AppText variant="small" color={colors.chipBorder}>{label}</AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.page },
  header: { backgroundColor: colors.text, padding: 16, gap: 14 },
  headerTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  totals: { flexDirection: 'row', gap: 8 },
  total: { flex: 1, backgroundColor: 'rgba(255,255,255,0.12)', borderRadius: radii.image, paddingVertical: 8, paddingHorizontal: 10 },
  body: { padding: 12, gap: 10, paddingBottom: 24 },
  note: { textAlign: 'center' },
  center: { alignItems: 'center', gap: 10, padding: 16, textAlign: 'center' },
  banner: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingLeft: 14, borderRadius: radii.image, backgroundColor: tags.free.bg },
  bannerBtn: { minHeight: tap.min, paddingHorizontal: 14, justifyContent: 'center' },
  listHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', paddingHorizontal: 4 },
  card: { backgroundColor: colors.white, borderRadius: radii.surface, overflow: 'hidden' },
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
  bottom: { flexDirection: 'row', gap: 10, padding: 16, paddingBottom: 24, backgroundColor: colors.white, borderTopWidth: 1, borderTopColor: colors.border },
  flex: { flex: 1 },
  flex2: { flex: 2 },
});
