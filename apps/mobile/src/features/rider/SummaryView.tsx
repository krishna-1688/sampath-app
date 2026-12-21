import { ScrollView, StyleSheet, View, StatusBar } from 'react-native';
import { colors, radii, rupees, t, tags, type Lang, type RunSummary } from '@sampath/shared';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppText, FONT } from '../../ui/Text';
import { Icon } from '../../ui/Icon';
import { Button } from '../../ui/Button';

export interface SummaryViewProps {
  lang: Lang;
  dateLabel: string;
  summary: RunSummary;
  handedOver: boolean;
  onHandOver: () => void;
  onBack: () => void;
  onDone: () => void;
}

export function SummaryView(p: SummaryViewProps) {
  const s = t(p.lang).riderSummary;
  const r = p.summary;
  const insets = useSafeAreaInsets();

  if (p.handedOver) {
    return (
      <View style={[styles.screen, styles.doneBox]}>
        <AppText variant="title" style={styles.center}>{s.doneTitle}</AppText>
        <AppText variant="body" style={styles.center}>{s.doneText}</AppText>
        <Button label={s.back} onPress={p.onDone} />
      </View>
    );
  }

  const Row = ({ label, value, strong }: { label: string; value: string; strong?: boolean }) => (
    <View style={[styles.row, strong && styles.rowTotal]}>
      <AppText variant={strong ? 'bodyStrong' : 'body'} color={strong ? colors.text : colors.textMuted}>{label}</AppText>
      <AppText variant="bodyStrong">{value}</AppText>
    </View>
  );

  return (
    <View style={styles.screen}>
      <StatusBar barStyle="light-content" />
      <View style={[styles.header, { paddingTop: insets.top + 12 }]}>
        <AppText style={styles.kicker}>{t(p.lang).riderRun.brand}</AppText>
        <AppText style={styles.title} accessibilityRole="header">{s.title}</AppText>
        <AppText variant="body" color={colors.chipBorder}>{p.dateLabel}</AppText>
      </View>
      <ScrollView contentContainerStyle={styles.body}>
        <View style={styles.pair}>
          <View style={[styles.card, styles.flex]}><AppText variant="title" color={colors.shopGreen}>{String(r.delivered)}</AppText><AppText variant="small" color={colors.textMuted}>{s.delivered}</AppText></View>
          <View style={[styles.card, styles.flex]}><AppText variant="title" color={tags.full.fg}>{String(r.returned)}</AppText><AppText variant="small" color={colors.textMuted}>{s.returned}</AppText></View>
        </View>

        <View style={styles.card}>
          <Row label={s.upiPaid.replace('{n}', String(r.upi.count))} value={rupees(r.upi.amount)} />
          <Row label={s.cashPaid.replace('{n}', String(r.cash.count))} value={rupees(r.cash.amount)} />
          <Row label={s.total} value={rupees(r.collected)} strong />
        </View>

        <View style={styles.cash}>
          <View style={styles.rowBetween}>
            <AppText style={[styles.cashHead, styles.flex]}>{s.cashToHand}</AppText>
            <AppText style={styles.cashBig}>{rupees(r.cashToHandOver)}</AppText>
          </View>
          {r.cashList.length === 0 ? <AppText variant="body" color={colors.textMuted}>{s.noCash}</AppText> : r.cashList.map((c) => (
            <View key={c.order_id} style={styles.rowBetween}>
              <AppText variant="body">{[c.name, c.village].filter(Boolean).join(', ')}</AppText>
              <AppText variant="body">{rupees(c.amount)}</AppText>
            </View>
          ))}
        </View>

        {r.returnedList.map((o) => (
          <View key={o.order_id} style={[styles.card, styles.returned]}>
            <View style={styles.retIcon}><Icon name="back" size={18} color={colors.kumkum} strokeWidth={2.4} /></View>
            <View style={styles.flex}>
              <AppText variant="bodyStrong">{`${[o.name, o.village].filter(Boolean).join(', ')} · ${rupees(o.total)}`}</AppText>
              <AppText variant="body" color={colors.textMuted}>{s.returnedNote}</AppText>
            </View>
          </View>
        ))}
        {r.open > 0 ? <AppText variant="bodyStrong" color={colors.kumkum}>{s.open.replace('{n}', String(r.open))}</AppText> : null}
      </ScrollView>
      <View style={[styles.bottom, { paddingBottom: 12 + insets.bottom }]}>
        <Button label={r.cashToHandOver > 0 ? s.handOver.replace('{amount}', rupees(r.cashToHandOver)) : s.handOverNone} onPress={() => { if (r.open === 0) p.onHandOver(); }} disabled={r.open > 0} />
        <AppText variant="small" color={colors.textMuted} style={styles.center}>{s.hint}</AppText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.page },
  doneBox: { justifyContent: 'center', padding: 24, gap: 16 },
  center: { textAlign: 'center' },
  header: { backgroundColor: colors.text, paddingHorizontal: 16, paddingBottom: 16, gap: 2 },
  kicker: { fontFamily: FONT.title, fontSize: 11, lineHeight: 15, letterSpacing: 1, color: colors.turmeric },
  title: { fontFamily: FONT.title, fontSize: 21, lineHeight: 27, color: colors.white },
  cashHead: { fontFamily: FONT.title, fontSize: 15, lineHeight: 20 },
  cashBig: { fontFamily: FONT.title, fontSize: 24, lineHeight: 30 },
  retIcon: { width: 36, height: 36, borderRadius: 10, backgroundColor: tags.full.bg, alignItems: 'center', justifyContent: 'center' },
  body: { padding: 12, gap: 10, paddingBottom: 24 },
  pair: { flexDirection: 'row', gap: 10 },
  flex: { flex: 1 },
  card: { backgroundColor: colors.white, borderRadius: radii.surface, padding: 14, gap: 8 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  rowTotal: { borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 10 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 },
  cash: { backgroundColor: tags.swapped.bg, borderRadius: radii.card, padding: 14, gap: 6 },
  returned: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  bottom: { paddingHorizontal: 16, paddingTop: 12, gap: 8, backgroundColor: colors.white, borderTopWidth: 1, borderTopColor: colors.border },
});
