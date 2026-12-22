import { Pressable, ScrollView, StyleSheet, View, StatusBar } from 'react-native';
import { kmText, FAIL_REASONS, callUrl, colors, navigateUrl, payLabel, radii, rupees, shadows, smsUrl, t, tags, type FailReason, type Lang, type RiderStop, type StopItem } from '@sampath/shared';
import { BottomBar } from '../../ui/BottomBar';
import { EmptyState } from '../../ui/EmptyState';
import { Header } from '../../ui/Header';
import { Skeleton } from '../../ui/Skeleton';
import { AppText, FONT } from '../../ui/Text';
import { Icon, type IconName } from '../../ui/Icon';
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
        <StatusBar barStyle="dark-content" />
        <View style={styles.doneIcon}><Icon name="check" size={34} color={colors.shopGreen} strokeWidth={2.6} /></View>
        <AppText variant="section" style={styles.center}>{p.outcome.status === 'cancelled' ? s.cancelledDone : p.outcome.status === 'queued' ? s.queuedDone : s.returnedDone}</AppText>
        <Button label={s.backToRun} onPress={p.onDone} />
      </View>
    );
  }
  if (p.loadError || !p.stop) {
    return (
      <View style={styles.screen}>
        <StatusBar barStyle="light-content" />
        <Header safeTop tone="dark" title={t(p.lang).riderRun.title} onBack={p.onBack} backLabel={s.back} />
        {p.loadError ? <EmptyState icon="truck" title={s.loadError} /> : <View style={styles.wait}><Skeleton rows={4} rowHeight={110} /></View>}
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

  const Tile = ({ label, url, primary, icon }: { label: string; url: string | null; primary?: boolean; icon: IconName }) => (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: !url }} disabled={!url} onPress={() => url && p.onOpenUrl(url)}
      style={[styles.tile, primary ? styles.tilePrimary : styles.tileSecondary, !url && styles.tileOff]}>
      <Icon name={icon} size={20} color={primary ? colors.white : colors.shopGreen} />
      <AppText style={[styles.tileText, { color: primary ? colors.white : colors.shopGreen }]} numberOfLines={1} adjustsFontSizeToFit>{label}</AppText>
    </Pressable>
  );

  return (
    <View style={styles.screen}>
      <StatusBar barStyle="light-content" />
      <Header safeTop tone="dark" title={s.orderNo.replace('{n}', String(o.id))} onBack={p.onBack} backLabel={s.back} right={o.km != null ? <View style={styles.kmPill}><AppText style={styles.kmText}>{`${kmText(o.km)} km`}</AppText></View> : null} />
      <ScrollView contentContainerStyle={styles.body}>
        {nav ? (
          <View style={styles.map} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            <View style={[styles.road, styles.roadH]} />
            <View style={[styles.road, styles.roadV]} />
            <View style={styles.mapPin}><Icon name="pin" size={34} color={colors.kumkum} strokeWidth={2.6} /></View>
          </View>
        ) : null}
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
          <Tile label={s.navigate} url={nav} primary icon="navigate" />
          <Tile label={s.call} url={call} icon="phone" />
          <Tile label={s.message} url={sms} icon="chat" />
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
                <AppText style={[styles.reasonText, { color: p.reason === r ? colors.kumkum : colors.text }]}>{reasonName(r)}</AppText>
              </Pressable>
            ))}
          </View>
          {p.reason ? <Button label={s.confirmFail.replace('{reason}', reasonName(p.reason))} onPress={p.onConfirmFail} variant="secondary" disabled={p.sending} style={styles.confirm} /> : null}
          {p.sendError ? <AppText variant="bodyStrong" color={colors.kumkum}>{s.error}</AppText> : null}
        </View>
      </ScrollView>
      <BottomBar>
        <Button label={s.handedOver.replace('{amount}', rupees(o.total))} onPress={p.onHandedOver} disabled={p.sending} />
      </BottomBar>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.page },
  doneBox: { justifyContent: 'center', padding: 24, gap: 16 },
  center: { textAlign: 'center' },
  kmPill: { backgroundColor: colors.turmeric, borderRadius: 999, marginRight: 8, paddingHorizontal: 12, paddingVertical: 4 },
  kmText: { fontFamily: FONT.title, fontSize: 12, lineHeight: 17, color: colors.text },
  map: { height: 120, marginHorizontal: -16, marginTop: -16, backgroundColor: colors.shopGreenTint, overflow: 'hidden' },
  road: { position: 'absolute', backgroundColor: colors.white },
  roadH: { left: 0, right: 0, top: 36, height: 10 },
  roadV: { top: 0, bottom: 0, left: '55%', width: 10 },
  mapPin: { position: 'absolute', left: '51%', top: 26 },
  tileText: { fontFamily: FONT.title, fontSize: 14, lineHeight: 19 },
  reasonText: { fontFamily: FONT.title, fontSize: 13, lineHeight: 18, textAlign: 'center' },
  wait: { padding: 16 },
  doneIcon: { alignSelf: 'center', width: 80, height: 80, borderRadius: 40, backgroundColor: colors.shopGreenTint, alignItems: 'center', justifyContent: 'center' },
  body: { padding: 16, gap: 14, paddingBottom: 24 },
  card: { backgroundColor: colors.white, borderRadius: radii.surface, padding: 16, gap: 8, boxShadow: shadows.card },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 },
  flex: { flex: 1 },
  amt: { alignItems: 'flex-end' },
  landmark: { padding: 10, borderRadius: radii.image, backgroundColor: tags.swapped.bg },
  tiles: { flexDirection: 'row', gap: 8 },
  tile: { flex: 1, minHeight: 72, borderRadius: radii.button, alignItems: 'center', justifyContent: 'center', gap: 4, paddingHorizontal: 4 },
  tilePrimary: { backgroundColor: colors.shopGreen },
  tileSecondary: { backgroundColor: colors.white, borderWidth: 1.5, borderColor: colors.shopGreen },
  tileOff: { opacity: 0.4 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 28 },
  reasonHead: { marginHorizontal: 4, marginBottom: 6 },
  reasons: { flexDirection: 'row', gap: 6 },
  reason: { flex: 1, minHeight: 52, paddingVertical: 6, borderRadius: radii.add, borderWidth: 1, borderColor: colors.chipBorder, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  reasonOn: { borderColor: colors.kumkum, backgroundColor: tags.full.bg },
  confirm: { marginTop: 8 },
});
