import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { colors, radii, shadows, t, type Lang } from '@sampath/shared';
import type { OrderErrorCode } from '@sampath/api';
import { BottomBar } from '../../ui/BottomBar';
import { Header } from '../../ui/Header';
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
  onBack?: () => void;
}

export function EditOrderView(p: EditOrderViewProps) {
  const s = t(p.lang).editOrder;
  const [asking, setAsking] = useState(false);
  const labels = itemLabels(p.lang);
  const err: Partial<Record<OrderErrorCode, string>> = { not_editable: s.tooLate, unavailable: s.errUnavailable, max_qty: s.errMaxQty, below_min: s.errBelowMin, empty_cart: s.errEmpty };
  const message = p.state === 'error' ? err[p.errorCode ?? 'unknown'] ?? s.errUnknown : p.state === 'saved' ? s.saved : null;
  return (
    <View style={styles.page}>
    <Header safeTop title={s.title.replace('{n}', String(p.orderId))} onBack={p.onBack} backLabel={t(p.lang).shell.back} />
    <ScrollView style={styles.scroll} contentContainerStyle={styles.screen}>
      {p.lines.map((l) => (
        <View key={l.variantId} style={styles.line}>
          <View style={styles.scroll}><AppText variant="bodyStrong">{l.name}</AppText><AppText variant="small" color={colors.textMuted}>{l.size}</AppText></View>
          <Stepper value={l.qty} max={99} onChange={(n) => p.onQty(l.variantId, n)} onRemove={() => p.onRemove(l.variantId)} labels={labels.stepper} />
        </View>
      ))}
      {message ? <AppText variant="bodyStrong" color={p.state === 'error' ? colors.kumkum : colors.shopGreen}>{message}</AppText> : null}
      {p.state === 'error' && p.errorCode === 'not_editable' ? <Button label={t(p.lang).orderPage.callShop} variant="secondary" onPress={p.onShopCall} /> : null}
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
    {p.cancelOnly ? null : <BottomBar><Button label={s.save} onPress={p.onSave} disabled={!p.dirty || p.state === 'saving'} loading={p.state === 'saving'} /></BottomBar>}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.page },
  scroll: { flex: 1 },
  screen: { padding: 16, gap: 12, paddingBottom: 32 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.white, padding: 14, borderRadius: radii.card, boxShadow: shadows.card },
  ask: { gap: 10, padding: 16, backgroundColor: colors.white, borderRadius: radii.surface, boxShadow: shadows.card },
});
