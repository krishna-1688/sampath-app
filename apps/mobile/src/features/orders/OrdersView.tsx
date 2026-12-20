import { FlatList, Pressable, StyleSheet, View } from 'react-native';
import { colors, orderChip, radii, tags, rupees, t, tap, type Lang, type OrderStatus } from '@sampath/shared';
import type { OrderRow } from '@sampath/api';
import { AppText } from '../../ui/Text';
import { Button } from '../../ui/Button';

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
}

const TONE = {
  info: { bg: colors.chipBg, fg: colors.textChip },
  action: tags.swapped,
  good: tags.free,
  bad: tags.full,
} as const;

export function OrdersView(p: OrdersViewProps) {
  const s = t(p.lang).ordersPage;
  const chipLabel = s.chip as Record<string, string>;
  return (
    <View style={styles.screen}>
      <AppText variant="title" accessibilityRole="header" style={styles.title}>{s.title}</AppText>
      <View style={styles.tabs} accessibilityRole="tablist">
        {(['items', 'list'] as const).map((k) => (
          <Pressable key={k} accessibilityRole="tab" accessibilityLabel={k === 'items' ? s.tabOrders : s.tabLists} accessibilityState={{ selected: p.tab === k }}
            onPress={() => p.onTab(k)} style={[styles.tab, p.tab === k && styles.tabOn]}>
            <AppText variant="bodyStrong" color={p.tab === k ? colors.shopGreen : colors.textMuted}>{k === 'items' ? s.tabOrders : s.tabLists}</AppText>
          </Pressable>
        ))}
      </View>
      {p.error ? (
        <View style={styles.center}><AppText variant="body">{s.error}</AppText><Button label={s.retry} onPress={p.onRetry} /></View>
      ) : p.rows.length === 0 && !p.loading ? (
        <View style={styles.center}><AppText variant="body" color={colors.textMuted}>{p.tab === 'list' ? s.emptyLists : s.empty}</AppText></View>
      ) : (
        <FlatList
          data={p.rows}
          keyExtractor={(r) => String(r.id)}
          contentContainerStyle={styles.list}
          ListFooterComponent={p.hasMore ? <Button label={s.loadMore} variant="secondary" onPress={p.onLoadMore} /> : undefined}
          renderItem={({ item }) => {
            const chip = orderChip(item.status as OrderStatus);
            const tone = TONE[chip.tone];
            return (
              <Pressable accessibilityRole="button" accessibilityLabel={`${s.open} ${item.id}`} onPress={() => p.onOpen(item.id)} style={styles.card}>
                <View style={styles.row}>
                  <AppText variant="bodyStrong">{s.order.replace('{n}', String(item.id))}</AppText>
                  <View style={[styles.chip, { backgroundColor: tone.bg }]}><AppText variant="small" color={tone.fg}>{chipLabel[chip.key]}</AppText></View>
                </View>
                <AppText variant="small" color={colors.textMuted}>{s.items.replace('{n}', String(item.item_count))}{item.total != null ? ` · ${rupees(item.total)}` : ''}</AppText>
                <View style={styles.row}>
                  {item.status === 'delivered' ? <Button label={s.repeat} variant="secondary" onPress={() => p.onRepeat(item.id)} /> : null}
                  {item.bill_no ? <Button label={s.seeBill} variant="secondary" onPress={() => p.onBill(item.id)} /> : null}
                </View>
              </Pressable>
            );
          }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.page },
  title: { padding: 16 },
  tabs: { flexDirection: 'row', paddingHorizontal: 16, gap: 8 },
  tab: { minHeight: tap.min, paddingHorizontal: 16, justifyContent: 'center', borderBottomWidth: 2, borderBottomColor: 'transparent' },
  tabOn: { borderBottomColor: colors.shopGreen },
  list: { padding: 16, gap: 10 },
  card: { backgroundColor: colors.white, borderRadius: radii.surface, padding: 14, gap: 8, borderWidth: 1, borderColor: colors.border },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  chip: { borderRadius: radii.tag, paddingHorizontal: 8, paddingVertical: 4 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, padding: 24 },
});
