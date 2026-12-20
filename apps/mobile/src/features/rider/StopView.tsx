import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { FAIL_REASONS, callUrl, colors, navigateUrl, payLabel, radii, rupees, smsUrl, t, tags, tap, type FailReason, type Lang, type RiderStop, type StopItem } from '@sampath/shared';
import { AppText } from '../../ui/Text';
import { Button } from '../../ui/Button';

export interface StopViewProps {
  lang: Lang;
  stop: { order: RiderStop; items: StopItem[] } | null;
  reason: FailReason | null;
  sending: boolean;
  sendError: boolean;
  outcome: { status: string; codBlocked: boolean } | null;
  loadError: boolean;
  onBack: () => void;
  onOpenUrl: (url: string) => void;
  onReason: (r: FailReason) => void;
  onConfirmFail: () => void;
  onHandedOver: () => void;
  onDone: () => void;
}

export function StopView(p: StopViewProps) {
  const s = t(p.lang).riderStop;

  if (p.outcome) {
    return (
      <View style={[styles.screen, styles.doneBox]}>
        <AppText variant="section" style={styles.center}>{p.outcome.status === 'cancelled' ? s.cancelledDone : p.outcome.status === 'queued' ? s.queuedDone : s.returnedDone}</AppText>
        <Button label={s.backToRun} onPress={p.onDone} />
      </View>
    );
  }
  if (p.loadError || !p.stop) {
    return (
      <View style={[styles.screen, styles.doneBox]}>
        {p.loadError ? <AppText variant="bodyStrong" style={styles.center}>{s.loadError}</AppText> : null}
        <Button label={s.back} onPress={p.onBack} variant="secondary" />
      </View>
    );
  }

  const o = p.stop.order;
  const nav = navigateUrl(o.lat, o.lng);
  const call = callUrl(o.phone);
  const sms = smsUrl(o.phone, s.smsBody);
  const upi = payLabel(o.pay_mode) === 'upi';
  const reasonName = (r: FailReason) => (s.reason as Record<string, string>)[r] ?? r;
  const itemName = (i: StopItem) => (p.lang === 'ta' ? i.name_ta : i.name_en);

  const Tile = ({ label, url, primary }: { label: string; url: string | null; primary?: boolean }) => (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: !url }} disabled={!url} onPress={() => url && p.onOpenUrl(url)}
      style={[styles.tile, primary ? styles.tilePrimary : styles.tileSecondary, !url && styles.tileOff]}>
      <AppText variant="bodyStrong" color={primary ? colors.white : colors.shopGreen}>{label}</AppText>
    </Pressable>
  );

  return (
    <View style={styles.screen}>
      <Pressable accessibilityRole="button" accessibilityLabel={s.back} onPress={p.onBack} style={styles.back}><AppText variant="bodyStrong">←</AppText></Pressable>
      <ScrollView contentContainerStyle={styles.body}>
        <View style={styles.card}>
          <View style={styles.rowBetween}>
            <View style={styles.flex}>
              <AppText variant="title" accessibilityRole="header">{o.name ?? ''}</AppText>
              <AppText variant="body" color={colors.textMuted}>{o.village ?? ''}</AppText>
            </View>
            <View style={styles.amt}>
              <AppText variant="title">{rupees(o.total)}</AppText>
              <AppText variant="caption" color={upi ? colors.shopGreen : tags.swapped.fg}>{upi ? s.collectUpi : s.collectCash}</AppText>
            </View>
          </View>
          <View style={styles.landmark}>
            <AppText variant="body"><AppText variant="bodyStrong">{s.landmark} </AppText>{o.landmark ?? s.noLandmark}</AppText>
          </View>
          {!nav ? <AppText variant="small" color={colors.textMuted}>{s.noPin}</AppText> : null}
          {o.tries >= 1 ? <AppText variant="bodyStrong" color={colors.kumkum}>{s.secondTry}</AppText> : null}
        </View>

        <View style={styles.tiles}>
          <Tile label={s.navigate} url={nav} primary />
          <Tile label={s.call} url={call} />
          <Tile label={s.message} url={sms} />
        </View>

        <View style={styles.card}>
          <View style={styles.rowBetween}>
            <AppText variant="bodyStrong">{s.items}</AppText>
            <AppText variant="small" color={colors.textMuted}>{s.itemCount.replace('{n}', String(p.stop.items.length))}</AppText>
          </View>
          {p.stop.items.map((i, n) => (
            <View key={n} style={styles.item}>
              <AppText variant="body" style={styles.flex}>{`${itemName(i)}${i.size ? ` ${i.size}` : ''} × ${i.qty}`}</AppText>
              {i.swapped ? <AppText variant="small" color={colors.textMuted}>{s.swapped}</AppText> : null}
            </View>
          ))}
        </View>

        <View>
          <AppText variant="small" color={colors.textMuted} style={styles.reasonHead}>{s.cantDeliver}</AppText>
          <View style={styles.reasons} accessibilityRole="radiogroup">
            {FAIL_REASONS.map((r) => (
              <Pressable key={r} accessibilityRole="radio" accessibilityLabel={reasonName(r)} accessibilityState={{ checked: p.reason === r }} onPress={() => p.onReason(r)} style={[styles.reason, p.reason === r && styles.reasonOn]}>
                <AppText variant="bodyStrong" color={p.reason === r ? colors.kumkum : colors.text}>{reasonName(r)}</AppText>
              </Pressable>
            ))}
          </View>
          {p.reason ? <Button label={s.confirmFail.replace('{reason}', reasonName(p.reason))} onPress={p.onConfirmFail} variant="secondary" disabled={p.sending} style={styles.confirm} /> : null}
          {p.sendError ? <AppText variant="bodyStrong" color={colors.kumkum}>{s.error}</AppText> : null}
        </View>
      </ScrollView>
      <View style={styles.bottom}>
        <Button label={s.handedOver.replace('{amount}', rupees(o.total))} onPress={p.onHandedOver} disabled={p.sending} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.page },
  doneBox: { justifyContent: 'center', padding: 24, gap: 16 },
  center: { textAlign: 'center' },
  back: { width: tap.min, height: tap.min, alignItems: 'center', justifyContent: 'center' },
  body: { padding: 12, gap: 10, paddingBottom: 24 },
  card: { backgroundColor: colors.white, borderRadius: radii.surface, padding: 14, gap: 8 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 },
  flex: { flex: 1 },
  amt: { alignItems: 'flex-end' },
  landmark: { padding: 10, borderRadius: radii.image, backgroundColor: tags.swapped.bg },
  tiles: { flexDirection: 'row', gap: 8 },
  tile: { flex: 1, minHeight: 72, borderRadius: radii.button, alignItems: 'center', justifyContent: 'center' },
  tilePrimary: { backgroundColor: colors.shopGreen },
  tileSecondary: { backgroundColor: colors.white, borderWidth: 1.5, borderColor: colors.shopGreen },
  tileOff: { opacity: 0.4 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 28 },
  reasonHead: { marginHorizontal: 4, marginBottom: 6 },
  reasons: { flexDirection: 'row', gap: 6 },
  reason: { flex: 1, minHeight: tap.min, borderRadius: radii.add, borderWidth: 1, borderColor: colors.chipBorder, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  reasonOn: { borderColor: colors.kumkum, backgroundColor: tags.full.bg },
  confirm: { marginTop: 8 },
  bottom: { padding: 16, paddingBottom: 24, backgroundColor: colors.white, borderTopWidth: 1, borderTopColor: colors.border },
});
