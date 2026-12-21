import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { bestValueId, colors, pickName, rupees, t, tap, unitPrice, type Lang } from '@sampath/shared';
import type { Item } from '@sampath/api';
import { AppText, FONT } from '../../ui/Text';
import { Button } from '../../ui/Button';
import { Icon } from '../../ui/Icon';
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
  const insets = useSafeAreaInsets();
  const total = p.item.variants.reduce((sum, v) => sum + p.qtyOf(v.id) * v.price, 0);
  const best = bestValueId(p.item.variants);
  const name = pickName(p.item, p.lang);
  const other = pickName(p.item, p.lang === 'ta' ? 'en' : 'ta');
  return (
    <Modal testID="sheet" visible transparent animationType="slide" onRequestClose={p.onClose} statusBarTranslucent>
      <Pressable testID="sheet-backdrop" accessibilityLabel={name} style={styles.backdrop} onPress={p.onClose} />
      <View style={styles.closeWrap} pointerEvents="box-none">
        <Pressable accessibilityRole="button" accessibilityLabel={s.sizeSheet.close} onPress={p.onClose} style={styles.close}>
          <Icon name="close" size={20} color={colors.white} strokeWidth={2.4} />
        </Pressable>
      </View>
      <View style={styles.sheet}>
        <View style={styles.head}>
          <View style={styles.headPic}>{p.item.image ? <Image source={{ uri: p.item.image }} style={StyleSheet.absoluteFill} contentFit="contain" /> : null}</View>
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
                <View style={styles.pic}>{p.item.image ? <Image source={{ uri: p.item.image }} style={StyleSheet.absoluteFill} contentFit="contain" /> : null}</View>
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
                      <Pressable accessibilityRole="button" accessibilityLabel={s.item.notify} onPress={() => p.onNotify(v.id)} style={[styles.add, styles.notify]}>
                        <AppText style={styles.notifyText} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>{s.item.notify}</AppText>
                      </Pressable>
                    )
                ) : qty > 0 ? (
                  <Stepper value={qty} max={v.max_qty} labels={labels.stepper} onChange={(n) => p.onChange(v.id, n)} onRemove={() => p.onRemove(v.id)} />
                ) : (
                  <Pressable accessibilityRole="button" accessibilityLabel={s.add} onPress={() => p.onAdd(v.id)} style={styles.add}>
                    <AppText style={styles.addText}>{s.add}</AppText>
                  </Pressable>
                )}
              </View>
            );
          })}
          {p.error ? <AppText variant="small" color={colors.kumkum}>{s.sizeSheet.notifyFailed}</AppText> : null}
        </ScrollView>
        <View style={[styles.foot, { paddingBottom: 12 + insets.bottom }]}>
          <AppText style={styles.total}>{`${s.sizeSheet.total}: ${rupees(total)}`}</AppText>
          <Button label={s.sizeSheet.done} onPress={p.onClose} style={styles.done} />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.4)' },
  flex: { flex: 1 },
  closeWrap: { flex: 1, justifyContent: 'flex-end', alignItems: 'center', paddingBottom: 12 },
  close: { width: tap.min, height: tap.min, borderRadius: 22, backgroundColor: colors.text, alignItems: 'center', justifyContent: 'center' },
  sheet: { backgroundColor: colors.white, borderTopLeftRadius: 24, borderTopRightRadius: 24, maxHeight: '75%' },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16, borderBottomWidth: 1, borderBottomColor: colors.divider },
  headPic: { width: 64, height: 64, borderRadius: 14, overflow: 'hidden', backgroundColor: colors.iconBg },
  title: { fontFamily: FONT.title, fontSize: 18, lineHeight: 22 },
  sub: { fontSize: 13, lineHeight: 18, color: colors.textMuted },
  list: { flexGrow: 0 },
  listBody: { padding: 16, gap: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 14, borderWidth: 1, borderColor: colors.chipBorder, backgroundColor: colors.white },
  rowOn: { borderWidth: 2, borderColor: colors.shopGreen, backgroundColor: colors.shopGreenTint },
  rowOff: { backgroundColor: colors.page },
  best: { position: 'absolute', top: -10, left: 12, zIndex: 1 },
  pic: { width: 52, height: 52, borderRadius: 10, overflow: 'hidden', backgroundColor: colors.iconBg },
  size: { fontFamily: FONT.title, fontSize: 15, lineHeight: 19 },
  muted: { color: colors.textMuted },
  priceRow: { flexDirection: 'row', alignItems: 'baseline', flexWrap: 'wrap', columnGap: 6 },
  price: { fontFamily: FONT.title, fontSize: 16, lineHeight: 20 },
  mrp: { fontSize: 12, lineHeight: 16, color: colors.textMuted, textDecorationLine: 'line-through' },
  off: { fontFamily: FONT.title, fontSize: 12, lineHeight: 16, color: colors.danger },
  unit: { fontSize: 11, lineHeight: 15, color: colors.textMuted },
  add: { height: tap.min, minWidth: 72, paddingHorizontal: 12, borderRadius: 10, borderWidth: 1.5, borderColor: colors.shopGreen, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center' },
  addText: { fontFamily: FONT.title, fontSize: 14, lineHeight: 20, letterSpacing: 0.8, color: colors.shopGreen },
  notify: { borderColor: colors.chipBorder, maxWidth: 112 },
  notifyText: { fontFamily: FONT.title, fontSize: 13, lineHeight: 18, color: colors.textChip },
  notified: { maxWidth: 112 },
  foot: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingTop: 12, borderTopWidth: 1, borderTopColor: colors.divider },
  total: { flex: 1, fontFamily: FONT.title, fontSize: 15, lineHeight: 20 },
  done: { flex: 1 },
});
