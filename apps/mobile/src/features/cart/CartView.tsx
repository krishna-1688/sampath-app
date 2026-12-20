import { FlatList, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { colors, pickName, radii, rupees, t, tap, type Lang } from '@sampath/shared';
import type { Item, Quote } from '@sampath/api';
import { AppText } from '../../ui/Text';
import { Button } from '../../ui/Button';
import { Stepper } from '../../ui/Stepper';
import { EmptyState } from '../../ui/EmptyState';
import { ItemCard } from '../../ui/ItemCard';
import { itemLabels } from '../../ui/itemLabels';

export type MissingChoice = 'call' | 'replace' | 'remove';

export interface CartViewProps {
  quote: Quote | null;
  empty?: boolean;
  error: boolean;
  lang: Lang;
  signedIn: boolean;
  arrives: string;
  missing: MissingChoice | null;
  note: string;
  suggestions: Item[];
  qtyOf: (variantId: string) => number;
  onMissing: (c: MissingChoice) => void;
  onNote: (s: string) => void;
  onChange: (variantId: string, qty: number) => void;
  onRemove: (variantId: string) => void;
  onAdd: (variantId: string) => void;
  onPlace: () => void;
  onLogin: () => void;
  onRetry: () => void;
  onChangeSlot: () => void;
  onAddMore: () => void;
  onAddList: () => void;
  onBrowse: () => void;
  onOpenProduct: (id: string) => void;
  onOpenSizes: (productId: string) => void;
  onNotify: (productId: string) => void;
}

const fill = (tpl: string, n: number | string) => tpl.replace('{n}', String(n));

export function CartView(p: CartViewProps) {
  const s = t(p.lang);
  const c = s.cartPage;
  const labels = itemLabels(p.lang);

  if (p.empty) {
    return <EmptyState title={c.emptyTitle} body={c.emptyBody} actionLabel={c.browse} onAction={p.onBrowse} />;
  }
  if (!p.quote) {
    return p.error ? <EmptyState title={c.quoteFailed} actionLabel={c.retry} onAction={p.onRetry} /> : null;
  }
  const q = p.quote;
  const anyUnavailable = q.lines.some((l) => !l.available);
  const gap = Math.max(0, q.min_order - q.subtotal);
  const needsLocation = !q.zone;

  // One decision about the main button, in the order the customer has to deal with things.
  let cta: { label: string; disabled: boolean; onPress: () => void };
  if (!p.signedIn) cta = { label: c.loginToOrder, disabled: false, onPress: p.onLogin };
  else if (q.below_min) cta = { label: fill(c.needMore, gap), disabled: true, onPress: p.onPlace };
  else cta = { label: s.checkout, disabled: !p.missing || anyUnavailable, onPress: p.onPlace };

  const options: [MissingChoice, string][] = [['call', c.missCall], ['replace', c.missReplace], ['remove', c.missRemove]];

  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content}>
        <AppText variant="title" accessibilityRole="header">{c.title}</AppText>
        <AppText variant="small" color={colors.shopGreen}>
          {fill(c.items, q.lines.length)}{q.savings_vs_mrp > 0 ? ` · ${fill(c.save, q.savings_vs_mrp)}` : ''}
        </AppText>

        <View style={styles.card}>
          <AppText variant="bodyStrong">{p.arrives}</AppText>
          <Pressable accessibilityRole="button" accessibilityLabel={c.change} onPress={p.onChangeSlot} style={styles.link}>
            <AppText variant="bodyStrong" color={colors.shopGreen}>{c.change}</AppText>
          </Pressable>
        </View>

        {!needsLocation ? (
          <View style={[styles.card, styles.green]}>
            <AppText variant="small" color={colors.headerGreen}>
              {q.free_delivery_gap > 0 ? `${s.freeDeliveryGap}: ${rupees(q.free_delivery_gap)}` : s.freeDelivery}
            </AppText>
          </View>
        ) : null}

        <View style={styles.card}>
          {q.lines.map((l) => (
            <View key={l.variant_id} style={[styles.line, !l.available && styles.dim]}>
              <View style={styles.lineText}>
                <AppText variant="bodyStrong">{pickName(l, p.lang)}</AppText>
                <AppText variant="caption" color={colors.textMuted}>{l.size}</AppText>
                {l.available ? <AppText variant="price">{rupees(l.line_total / Math.max(1, l.qty))}</AppText>
                  : <AppText variant="small" color={colors.kumkum}>{c.unavailable}</AppText>}
              </View>
              {l.available ? (
                <Stepper value={l.qty} max={99} onChange={(n) => p.onChange(l.variant_id, n)} onRemove={() => p.onRemove(l.variant_id)} labels={labels.stepper} />
              ) : (
                <Pressable accessibilityRole="button" accessibilityLabel={`${s.item.decrease} ${pickName(l, p.lang)}`} onPress={() => p.onRemove(l.variant_id)} style={styles.link}>
                  <AppText variant="bodyStrong" color={colors.kumkum}>×</AppText>
                </Pressable>
              )}
            </View>
          ))}
          <View style={styles.row}>
            <Pressable accessibilityRole="button" accessibilityLabel={c.addMore} onPress={p.onAddMore} style={styles.link}>
              <AppText variant="bodyStrong" color={colors.shopGreen}>{c.addMore}</AppText>
            </Pressable>
            <Pressable accessibilityRole="button" accessibilityLabel={c.addList} onPress={p.onAddList} style={styles.link}>
              <AppText variant="bodyStrong" color={colors.shopGreen}>{c.addList}</AppText>
            </Pressable>
          </View>
        </View>

        {p.suggestions.length > 0 ? (
          <View>
            <AppText variant="section" accessibilityRole="header">{c.alsoAdd}</AppText>
            <FlatList horizontal showsHorizontalScrollIndicator={false} data={p.suggestions} keyExtractor={(i) => i.id}
              ItemSeparatorComponent={() => <View style={styles.sep} />}
              renderItem={({ item }) => (
                <View style={styles.cardBox}>
                  <ItemCard item={item} lang={p.lang} qty={p.qtyOf(item.suggested_variant_id ?? item.variants[0]?.id ?? '')} labels={labels}
                    onPress={p.onOpenProduct} onAdd={p.onAdd} onChange={p.onChange} onRemove={p.onRemove} onOpenSizes={p.onOpenSizes} onNotify={p.onNotify} />
                </View>
              )} />
          </View>
        ) : null}

        <View style={styles.card} accessibilityRole="radiogroup">
          <AppText variant="section" accessibilityRole="header">{c.missingTitle}</AppText>
          {options.map(([key, label]) => (
            <Pressable key={key} accessibilityRole="radio" accessibilityLabel={label} accessibilityState={{ checked: p.missing === key }}
              onPress={() => p.onMissing(key)} style={styles.opt}>
              <AppText variant="body">{(p.missing === key ? '◉ ' : '○ ') + label}</AppText>
            </Pressable>
          ))}
        </View>

        <View style={styles.card}>
          <AppText variant="section">{c.noteLabel}</AppText>
          <TextInput accessibilityLabel={c.noteLabel} value={p.note} onChangeText={p.onNote} placeholder={c.notePlaceholder} multiline style={styles.note} />
        </View>

        <View style={styles.card}>
          <AppText variant="section" accessibilityRole="header">{c.billTitle}</AppText>
          <View style={styles.bill}><AppText variant="body">{c.itemsTotal}</AppText><AppText variant="bodyStrong">{rupees(q.subtotal)}</AppText></View>
          <View style={styles.bill}>
            <AppText variant="body">{c.deliveryFee}</AppText>
            <AppText variant="bodyStrong" color={needsLocation ? colors.textMuted : colors.shopGreen}>
              {needsLocation ? c.afterLocation : q.delivery_fee === 0 ? c.free : rupees(q.delivery_fee)}
            </AppText>
          </View>
          <View style={[styles.bill, styles.total]}><AppText variant="price">{c.toPay}</AppText><AppText variant="price">{rupees(q.total)}</AppText></View>
          <AppText variant="caption" color={colors.textMuted}>{c.estimate}</AppText>
        </View>
      </ScrollView>
      <View style={styles.bar}>
        <Button label={cta.label} onPress={cta.onPress} disabled={cta.disabled} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.page },
  content: { padding: 12, gap: 12, paddingBottom: 110 },
  card: { backgroundColor: colors.white, borderRadius: radii.surface, padding: 14, gap: 6 },
  green: { backgroundColor: colors.shopGreenTint },
  line: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8 },
  lineText: { flex: 1, gap: 2 },
  dim: { opacity: 0.55 },
  row: { flexDirection: 'row', justifyContent: 'space-between' },
  link: { minHeight: tap.min, minWidth: tap.min, justifyContent: 'center' },
  opt: { minHeight: tap.min, justifyContent: 'center' },
  note: { minHeight: 64, borderWidth: 1, borderColor: colors.chipBorder, borderRadius: radii.add, padding: 10, fontSize: 14, color: colors.text, textAlignVertical: 'top' },
  bill: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4 },
  total: { borderTopWidth: 1, borderTopColor: colors.chipBorder, marginTop: 6, paddingTop: 10 },
  sep: { width: 8 },
  cardBox: { width: 140 },
  bar: { position: 'absolute', left: 0, right: 0, bottom: 0, padding: 12, paddingBottom: 20, backgroundColor: colors.white, borderTopWidth: 1, borderTopColor: colors.border },
});
