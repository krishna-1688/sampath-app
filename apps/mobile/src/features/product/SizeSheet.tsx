import { StyleSheet, View } from 'react-native';
import { colors, pickName, rupees, t, type Lang } from '@sampath/shared';
import type { Item } from '@sampath/api';
import { AppText } from '../../ui/Text';
import { Button } from '../../ui/Button';
import { Sheet } from '../../ui/Sheet';
import { Stepper } from '../../ui/Stepper';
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
  const total = p.item.variants.reduce((sum, v) => sum + p.qtyOf(v.id) * v.price, 0);
  return (
    <Sheet visible onClose={p.onClose} title={pickName(p.item, p.lang)}>
      {p.item.variants.map((v) => {
        const qty = p.qtyOf(v.id);
        return (
          <View key={v.id} style={styles.row}>
            <View style={styles.info}>
              <AppText variant="bodyStrong">{v.size}</AppText>
              <AppText variant="price">{rupees(v.price)}</AppText>
              {!v.available ? <AppText variant="caption" color={colors.kumkum}>{s.product.soldOut}</AppText> : null}
            </View>
            {!v.available ? (
              p.notified.has(v.id)
                ? <AppText variant="caption" color={colors.shopGreen}>{s.sizeSheet.notified}</AppText>
                : <Button label={s.item.notify} variant="secondary" onPress={() => p.onNotify(v.id)} />
            ) : qty > 0 ? (
              <Stepper value={qty} max={v.max_qty} labels={labels.stepper} onChange={(n) => p.onChange(v.id, n)} onRemove={() => p.onRemove(v.id)} />
            ) : (
              <Button label={s.add} variant="secondary" onPress={() => p.onAdd(v.id)} />
            )}
          </View>
        );
      })}
      {p.error ? <AppText variant="small" color={colors.kumkum}>{s.sizeSheet.notifyFailed}</AppText> : null}
      <AppText variant="bodyStrong" style={styles.total}>{`${s.sizeSheet.total}: ${rupees(total)}`}</AppText>
      <Button label={s.sizeSheet.done} onPress={p.onClose} />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 8, gap: 12 },
  info: { flex: 1 },
  total: { marginVertical: 12 },
});
