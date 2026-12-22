import { ScrollView, StyleSheet, View } from 'react-native';
import { bestValueId, colors, pickName, rupees, t, unitPrice, type Lang } from '@sampath/shared';
import type { Item } from '@sampath/api';
import { AppText, FONT } from '../../ui/Text';
import { Button } from '../../ui/Button';
import { AddButton } from '../../ui/AddButton';
import { useBottomSpace } from '../../ui/BottomBar';
import { Picture } from '../../ui/Picture';
import { SheetModal } from '../../ui/SheetModal';
import { Stepper } from '../../ui/Stepper';
import { Tag } from '../../ui/Tag';
import { itemLabels } from '../../ui/itemLabels';

export interface SizeSheetProps {
  item: Item;
  lang: Lang;
  qtyOf: (variantId: string) => number;
  notified: Set<string>;
  error?: boolean;
  onAdd: (variantId: string) => void;
  onChange: (variantId: string, qty: number) => void;
  onRemove: (variantId: string) => void;
  onNotify: (variantId: string) => void;
  onClose: () => void;
}

/** Design 13: every size with its own Add / stepper; sold-out sizes stay visible with Notify me. */
export function SizeSheet(p: SizeSheetProps) {
  const s = t(p.lang);
  const labels = itemLabels(p.lang);
  const bottom = useBottomSpace();
  const total = p.item.variants.reduce((sum, v) => sum + p.qtyOf(v.id) * v.price, 0);
  const best = bestValueId(p.item.variants);
  const name = pickName(p.item, p.lang);
  const other = pickName(p.item, p.lang === 'ta' ? 'en' : 'ta');
  return (
    <SheetModal visible onClose={p.onClose} label={name} closeLabel={s.sizeSheet.close}>
        <View style={styles.head}>
          <Picture uri={p.item.image} name={p.item.name_en} glyph={30} style={styles.headPic} />
          <View style={styles.flex}>
            <AppText accessibilityRole="header" style={styles.title}>{name}</AppText>
            <AppText style={styles.sub}>{`${other} · ${s.sizeSheet.choose}`}</AppText>
          </View>
        </View>
        <ScrollView style={styles.list} contentContainerStyle={styles.listBody}>
          {p.item.variants.map((v) => {
            const qty = p.qtyOf(v.id);
            const u = unitPrice(v.size, v.price);
            const on = qty > 0;
            return (
              <View key={v.id} style={[styles.row, on && styles.rowOn, !v.available && styles.rowOff]}>
                {best === v.id ? <View style={styles.best}><Tag variant="bestValue" label={s.product.bestValue} /></View> : null}
                <View style={styles.flex}>
                  <AppText style={[styles.size, !v.available && styles.muted]}>{v.size}</AppText>
                  <View style={styles.priceRow}>
                    <AppText style={[styles.price, !v.available && styles.muted]}>{rupees(v.price)}</AppText>
                    {v.mrp > v.price ? <AppText style={styles.mrp}>{rupees(v.mrp)}</AppText> : null}
                    {v.off_pct > 0 ? <AppText style={styles.off}>{s.item.off.replace('{n}', String(v.off_pct))}</AppText> : null}
                  </View>
                  {u ? <AppText style={styles.unit}>{`${rupees(u.amount)}/${u.per}`}</AppText> : null}
                  {!v.available ? <AppText variant="caption" color={colors.kumkum}>{s.product.soldOut}</AppText> : null}
                </View>
                {!v.available ? (
                  p.notified.has(v.id)
                    ? <AppText variant="caption" color={colors.shopGreen} style={styles.notified}>{s.sizeSheet.notified}</AppText>
                    : (
                      <AddButton quiet label={s.item.notify} accessibilityLabel={s.item.notify} onPress={() => p.onNotify(v.id)} />
                    )
                ) : qty > 0 ? (
                  <Stepper value={qty} max={v.max_qty} labels={labels.stepper} onChange={(n) => p.onChange(v.id, n)} onRemove={() => p.onRemove(v.id)} />
                ) : (
                  <AddButton label={s.add} accessibilityLabel={s.add} onPress={() => p.onAdd(v.id)} />
                )}
              </View>
            );
          })}
          {p.error ? <AppText variant="small" color={colors.kumkum}>{s.sizeSheet.notifyFailed}</AppText> : null}
        </ScrollView>
        <View style={[styles.foot, { paddingBottom: bottom }]}>
          <AppText style={styles.total}>{`${s.sizeSheet.total}: ${rupees(total)}`}</AppText>
          <Button label={s.sizeSheet.done} onPress={p.onClose} style={styles.done} />
        </View>
    </SheetModal>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16, borderBottomWidth: 1, borderBottomColor: colors.divider },
  headPic: { width: 56, height: 56, borderRadius: 14 },
  title: { fontFamily: FONT.title, fontSize: 18, lineHeight: 25 },
  sub: { fontSize: 13, lineHeight: 18, color: colors.textMuted },
  list: { flexGrow: 0, flexShrink: 1 },
  listBody: { padding: 16, gap: 14 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 12, paddingVertical: 16, borderRadius: 16, borderWidth: 1.5, borderColor: colors.border, backgroundColor: colors.white },
  rowOn: { borderColor: colors.shopGreen, backgroundColor: colors.shopGreenTint },
  rowOff: { backgroundColor: colors.page },
  best: { position: 'absolute', top: -10, left: 12, zIndex: 1 },
  size: { fontFamily: FONT.title, fontSize: 15, lineHeight: 21 },
  muted: { color: colors.textMuted },
  priceRow: { flexDirection: 'row', alignItems: 'baseline', flexWrap: 'wrap', columnGap: 6 },
  price: { fontFamily: FONT.title, fontSize: 16, lineHeight: 22 },
  mrp: { fontSize: 12, lineHeight: 16, color: colors.textMuted, textDecorationLine: 'line-through' },
  off: { fontFamily: FONT.title, fontSize: 12, lineHeight: 17, color: colors.danger },
  unit: { fontSize: 11, lineHeight: 15, color: colors.textMuted },
  notified: { maxWidth: 112 },
  foot: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingTop: 12, borderTopWidth: 1, borderTopColor: colors.divider },
  total: { flex: 1, fontFamily: FONT.title, fontSize: 15, lineHeight: 21 },
  done: { flex: 1 },
});
