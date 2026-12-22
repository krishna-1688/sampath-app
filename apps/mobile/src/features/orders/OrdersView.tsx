import { Pressable, SectionList, StyleSheet, View } from 'react-native';
import { CUSTOMER_STEPS, colors, customerStep, orderChip, radii, shadows, tags, rupees, t, tap, type Lang, type OrderStatus } from '@sampath/shared';
import type { OrderRow } from '@sampath/api';
import { EmptyState } from '../../ui/EmptyState';
import { Header } from '../../ui/Header';
import { Skeleton } from '../../ui/Skeleton';
import { pressScale, useReducedMotion } from '../../ui/press';
import { AppText, FONT } from '../../ui/Text';
import { Button } from '../../ui/Button';
import { Icon } from '../../ui/Icon';

export interface OrdersViewProps {
  lang: Lang;
  tab: 'items' | 'list';
  rows: OrderRow[];
  loading: boolean;
  error: boolean;
  hasMore: boolean;
  onTab: (t: 'items' | 'list') => void;
  onLoadMore: () => void;
  onRetry: () => void;
  onOpen: (id: number) => void;
  onRepeat: (id: number) => void;
  onBill: (id: number) => void;
  onBack: () => void;
  /** For "Today" and dates; the screen passes the clock. */
  now?: Date;
}

const TONE = {
  info: tags.free,
  action: { bg: colors.cream, fg: colors.creamInk },
  good: { bg: colors.chipBg, fg: colors.textChip },
  bad: tags.full,
} as const;

const DONE = new Set(['delivered', 'cancelled', 'returned']);
const SLOT_END = { morning: '1 PM', evening: '7 PM' } as const;
const istDay = (d: Date) => new Date(d.getTime() + 330 * 60_000).toISOString().slice(0, 10);

export function OrdersView(p: OrdersViewProps) {
  const all = t(p.lang);
  const reduced = useReducedMotion();
  const s = all.ordersPage;
  const chipLabel = s.chip as Record<string, string>;
  const months = all.slotSheet.months.split(' ');
  const today = istDay(p.now ?? new Date());
  const tomorrow = istDay(new Date((p.now ?? new Date()).getTime() + 86_400_000));
  const dateText = (ymd: string) => `${Number(ymd.slice(8, 10))} ${months[Number(ymd.slice(5, 7)) - 1]}`;
  const dayText = (ymd: string | null) => (!ymd ? '' : ymd === today ? all.slotSheet.today : ymd === tomorrow ? all.slotSheet.tomorrow : dateText(ymd));

  const active = p.rows.filter((r) => !DONE.has(r.status));
  const earlier = p.rows.filter((r) => DONE.has(r.status));
  const sections = [
    ...(active.length ? [{ key: 'on', title: s.onTheWay, data: active }] : []),
    ...(earlier.length ? [{ key: 'earlier', title: s.earlier, data: earlier }] : []),
  ];

  const card = (item: OrderRow) => {
    const status = item.status as OrderStatus;
    const chip = orderChip(status);
    const tone = TONE[chip.tone];
    const done = DONE.has(item.status);
    const step = customerStep(status);
    const stepN = step ? CUSTOMER_STEPS.indexOf(step) + 1 : 0;
    const items = s.items.replace('{n}', String(item.item_count));
    const total = item.total != null ? rupees(item.total) : null;
    const title = `${s.order.replace('{n}', String(item.id))}${item.kind === 'list' && done ? ` · ${s.fromList}` : ''}`;
    let sub: string;
    if (item.status === 'delivered') sub = [s.deliveredOn.replace('{date}', dateText(item.slot_day ?? istDay(new Date(item.created_at)))), items, total].filter(Boolean).join(' · ');
    else if (item.status === 'cancelled' || item.status === 'returned') sub = s.cancelledOn.replace('{date}', dateText(istDay(new Date(item.created_at))));
    else if (item.status === 'list_received' || item.status === 'priced') sub = s.pricing;
    else sub = [items, total, dayText(item.slot_day)].filter(Boolean).join(' · ');
    const arriving = !done && stepN > 0 && item.slot_part
      ? (item.slot_day && item.slot_day !== today
        ? s.arrivingOn.replace('{day}', dayText(item.slot_day)).replace('{time}', SLOT_END[item.slot_part])
        : s.arrivingBy.replace('{time}', SLOT_END[item.slot_part]))
      : null;
    return (
      <Pressable accessibilityRole="button" accessibilityLabel={`${s.open} ${item.id}`} onPress={() => p.onOpen(item.id)}
        style={(st) => [styles.card, pressScale(reduced, st), chip.needsOk && styles.cardAsk, item.status === 'cancelled' && styles.cardDim]}>
        <View style={styles.head}>
          <View style={styles.flex}>
            <AppText style={styles.orderTitle}>{title}</AppText>
            <AppText style={styles.sub}>{sub}</AppText>
          </View>
          <View style={[styles.chip, { backgroundColor: tone.bg }]}><AppText style={[styles.chipText, { color: tone.fg }]}>{chipLabel[chip.key]}</AppText></View>
        </View>
        {!done && stepN > 0 ? (
          <View style={styles.bar} accessibilityLabel={s.progress.replace('{n}', String(stepN))}>
            {CUSTOMER_STEPS.map((k, i) => <View key={k} style={[styles.seg, i < stepN && styles.segOn]} />)}
          </View>
        ) : null}
        {arriving ? <AppText style={styles.line}>{arriving}</AppText> : null}
        {chip.needsOk && total ? <AppText style={styles.line}>{s.billReady.replace('{amount}', total)}</AppText> : null}
        {item.status === 'delivered' || item.bill_no ? (
          <View style={styles.actions}>
            {item.status === 'delivered' ? (
              <Pressable accessibilityRole="button" accessibilityLabel={s.repeat} onPress={() => p.onRepeat(item.id)} style={styles.repeat}>
                <Icon name="swap" size={16} color={colors.white} strokeWidth={2.4} />
                <AppText style={styles.repeatText}>{s.repeat}</AppText>
              </Pressable>
            ) : null}
            {item.bill_no ? (
              <Pressable accessibilityRole="button" accessibilityLabel={s.seeBill} onPress={() => p.onBill(item.id)} style={styles.bill}>
                <AppText style={styles.billText}>{s.seeBill}</AppText>
              </Pressable>
            ) : null}
          </View>
        ) : null}
      </Pressable>
    );
  };

  return (
    <View style={styles.screen}>
      <Header title={s.title} onBack={p.onBack} backLabel={all.shell.back}>
        <View style={styles.tabs} accessibilityRole="tablist">
          {(['items', 'list'] as const).map((k) => (
            <Pressable key={k} accessibilityRole="tab" accessibilityLabel={k === 'items' ? s.tabOrders : s.tabLists} accessibilityState={{ selected: p.tab === k }}
              onPress={() => p.onTab(k)} style={[styles.tab, p.tab === k && styles.tabOn]}>
              <AppText style={[styles.tabText, { color: p.tab === k ? colors.white : colors.textChip }]}>{k === 'items' ? s.tabOrders : s.tabLists}</AppText>
            </Pressable>
          ))}
        </View>
      </Header>
      {p.error ? (
        <EmptyState icon="list" title={s.error} actionLabel={s.retry} onAction={p.onRetry} />
      ) : p.rows.length === 0 && !p.loading ? (
        <EmptyState icon={p.tab === 'list' ? 'camera' : 'bag'} title={p.tab === 'list' ? s.emptyLists : s.empty} />
      ) : p.rows.length === 0 ? (
        <View style={styles.wait}><Skeleton rows={4} rowHeight={128} /></View>
      ) : (
        <SectionList
          sections={sections}
          keyExtractor={(r) => String(r.id)}
          contentContainerStyle={styles.list}
          stickySectionHeadersEnabled={false}
          renderSectionHeader={({ section }) => <AppText style={styles.section}>{section.title}</AppText>}
          ItemSeparatorComponent={() => <View style={styles.gap} />}
          ListFooterComponent={p.hasMore ? <View style={styles.more}><Button label={s.loadMore} variant="secondary" onPress={p.onLoadMore} /></View> : undefined}
          renderItem={({ item }) => card(item)}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.page },
  flex: { flex: 1 },
  tabs: { flexDirection: 'row', marginHorizontal: 16, marginBottom: 12, padding: 4, gap: 4, borderRadius: 999, backgroundColor: colors.chipBg },
  tab: { flex: 1, minHeight: tap.min, paddingHorizontal: 10, alignItems: 'center', justifyContent: 'center', borderRadius: 999 },
  tabOn: { backgroundColor: colors.shopGreen },
  tabText: { fontFamily: FONT.title, fontSize: 15, lineHeight: 21 },
  wait: { padding: 16 },
  list: { padding: 16, paddingTop: 4, paddingBottom: 32 },
  section: { fontFamily: FONT.title, fontSize: 12, lineHeight: 17, letterSpacing: 1.2, color: colors.textMuted, marginTop: 12, marginBottom: 10, marginLeft: 4 },
  gap: { height: 14 },
  card: { backgroundColor: colors.white, borderRadius: radii.surface, padding: 16, gap: 12, boxShadow: shadows.card },
  cardAsk: { borderWidth: 2, borderColor: colors.turmeric },
  cardDim: { opacity: 0.7 },
  head: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  orderTitle: { fontFamily: FONT.title, fontSize: 16, lineHeight: 22 },
  sub: { fontSize: 12, lineHeight: 17, color: colors.textMuted },
  chip: { borderRadius: 6, paddingHorizontal: 8, paddingVertical: 4 },
  chipText: { fontFamily: FONT.title, fontSize: 11, lineHeight: 15, letterSpacing: 0.6 },
  bar: { flexDirection: 'row', gap: 4 },
  seg: { flex: 1, height: 5, borderRadius: 3, backgroundColor: colors.divider },
  segOn: { backgroundColor: colors.shopGreen },
  line: { fontSize: 13, lineHeight: 18, color: colors.text },
  actions: { flexDirection: 'row', gap: 8 },
  repeat: { minHeight: tap.min, paddingHorizontal: 14, borderRadius: radii.buttonSecondary, backgroundColor: colors.shopGreen, flexDirection: 'row', alignItems: 'center', gap: 8 },
  repeatText: { fontFamily: FONT.title, fontSize: 14, lineHeight: 19, color: colors.white },
  bill: { minHeight: tap.min, paddingHorizontal: 14, borderRadius: radii.buttonSecondary, borderWidth: 1, borderColor: colors.chipBorder, backgroundColor: colors.white, justifyContent: 'center' },
  billText: { fontFamily: FONT.title, fontSize: 14, lineHeight: 19, color: colors.text },
  more: { marginTop: 12 },
});
