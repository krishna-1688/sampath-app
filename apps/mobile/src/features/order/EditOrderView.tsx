import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { colors, t, type Lang } from '@sampath/shared';
import type { OrderErrorCode } from '@sampath/api';
import { AppText } from '../../ui/Text';
import { Button } from '../../ui/Button';
import { Stepper } from '../../ui/Stepper';
import { itemLabels } from '../../ui/itemLabels';

export interface EditOrderViewProps {
  lang: Lang;
  orderId: number;
  lines: { variantId: string; name: string; size: string; qty: number }[];
  state: 'idle' | 'saving' | 'saved' | 'cancelled' | 'error';
  errorCode: OrderErrorCode | null;
  dirty: boolean;
  /** A photo list has no lines to change; it can only be cancelled. */
  cancelOnly?: boolean;
  onQty: (variantId: string, qty: number) => void;
  onRemove: (variantId: string) => void;
  onSave: () => void;
  onCancel: () => void;
  onShopCall: () => void;
}

export function EditOrderView(p: EditOrderViewProps) {
  const s = t(p.lang).editOrder;
  const [asking, setAsking] = useState(false);
  const labels = itemLabels(p.lang);
  const err: Partial<Record<OrderErrorCode, string>> = { not_editable: s.tooLate, unavailable: s.errUnavailable, max_qty: s.errMaxQty, below_min: s.errBelowMin, empty_cart: s.errEmpty };
  const message = p.state === 'error' ? err[p.errorCode ?? 'unknown'] ?? s.errUnknown : p.state === 'saved' ? s.saved : null;
  return (
    <ScrollView contentContainerStyle={styles.screen}>
      <AppText variant="title" accessibilityRole="header">{s.title.replace('{n}', String(p.orderId))}</AppText>
      {p.lines.map((l) => (
        <View key={l.variantId} style={styles.line}>
          <View style={{ flex: 1 }}><AppText variant="body">{l.name}</AppText><AppText variant="small" color={colors.textMuted}>{l.size}</AppText></View>
          <Stepper value={l.qty} max={99} onChange={(n) => p.onQty(l.variantId, n)} onRemove={() => p.onRemove(l.variantId)} labels={labels.stepper} />
        </View>
      ))}
      {message ? <AppText variant="bodyStrong" color={p.state === 'error' ? colors.kumkum : colors.shopGreen}>{message}</AppText> : null}
      {p.state === 'error' && p.errorCode === 'not_editable' ? <Button label={t(p.lang).orderPage.callShop} variant="secondary" onPress={p.onShopCall} /> : null}
      {p.cancelOnly ? null : <Button label={s.save} onPress={p.onSave} disabled={!p.dirty || p.state === 'saving'} />}
      {asking ? (
        <View style={styles.ask}>
          <AppText variant="bodyStrong">{s.cancelAsk}</AppText>
          <Button label={s.cancelYes} onPress={() => { setAsking(false); p.onCancel(); }} />
          <Button label={s.cancelNo} variant="secondary" onPress={() => setAsking(false)} />
        </View>
      ) : (
        <Button label={s.cancel} variant="secondary" onPress={() => setAsking(true)} />
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { padding: 16, gap: 12, backgroundColor: colors.page },
  line: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.white, padding: 12, borderRadius: 12 },
  ask: { gap: 8, padding: 12, backgroundColor: colors.white, borderRadius: 12 },
});
