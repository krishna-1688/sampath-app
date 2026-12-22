import { useState } from 'react';
import { KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, View, StatusBar } from 'react-native';
import { colors, radii, rupees, t, tap, type Lang } from '@sampath/shared';
import { useBottomSpace } from '../../ui/BottomBar';
import { Field } from '../../ui/Field';
import { Header } from '../../ui/Header';
import { AppText, FONT } from '../../ui/Text';
import { Icon } from '../../ui/Icon';
import { Button } from '../../ui/Button';
import type { PayResult } from './usePay';

export interface PayViewProps {
  lang: Lang;
  orderId: number;
  due: number;
  payMode: string | null;
  /** upi://pay link for the QR; null until the shop's UPI ID is known (OQ-08). */
  upiUri: string | null;
  result: PayResult;
  busy: boolean;
  error: 'bad_amount' | 'overpaid' | 'reason_required' | 'nothing_paid' | null;
  upi: string;
  cash: string;
  reason: string;
  onFull: (how: 'upi' | 'cash') => void;
  onCustom: () => void;
  onUpi: (v: string) => void;
  onCash: (v: string) => void;
  onReason: (v: string) => void;
  onBack: () => void;
  onDone: () => void;
}

export function PayView(p: PayViewProps) {
  const s = t(p.lang).riderPay;
  const [open, setOpen] = useState(false);
  const amount = rupees(p.due);
  const isUpi = p.payMode === 'upi';
  const bottom = useBottomSpace();

  if (p.result) {
    return (
      <View style={[styles.screen, styles.doneBox]}>
        <StatusBar barStyle="light-content" />
        <View style={styles.doneIcon}><Icon name={p.result === 'rejected' ? 'close' : 'check'} size={34} color={p.result === 'rejected' ? colors.kumkum : colors.shopGreen} strokeWidth={2.6} /></View>
        <AppText variant="section" color={colors.white} style={styles.center}>{p.result === 'sent' ? s.sent : p.result === 'queued' ? s.queued : s.rejected}</AppText>
        <Button label={s.backToRun} onPress={p.onDone} />
      </View>
    );
  }

  return (
    <KeyboardAvoidingView behavior="padding" style={styles.screen}>
      <StatusBar barStyle="light-content" />
      <Header safeTop tone="green" title={s.title} onBack={p.onBack} backLabel={s.back} />
      <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
        <View style={styles.qr}>
          <AppText style={styles.shopName}>SAMPATH SUPER MARKET</AppText>
          <AppText style={styles.big}>{amount}</AppText>
          <AppText variant="small" color={colors.textMuted} style={styles.center}>{`${s.scan} · ${s.orderNo.replace('{id}', String(p.orderId))}`}</AppText>
          {p.upiUri === null ? <AppText variant="small" color={colors.textMuted} style={styles.center}>{s.noVpa}</AppText> : null}
        </View>
        {isUpi ? (
          <View style={styles.noteRow}>
            <Icon name="mobile" size={20} color={colors.turmeric} />
            <AppText variant="body" color={colors.white} style={[styles.note, styles.flex]}>{s.askSuccess.replace('{amount}', amount)}</AppText>
          </View>
        ) : null}

        {open ? (
          <View style={styles.form}>
            <Field accessibilityLabel={s.upiAmount} placeholder={s.upiAmount} keyboardType="decimal-pad" value={p.upi} onChangeText={p.onUpi} />
            <Field accessibilityLabel={s.cashAmount} placeholder={s.cashAmount} keyboardType="decimal-pad" value={p.cash} onChangeText={p.onCash} />
            <Field accessibilityLabel={s.reason} placeholder={s.reason} value={p.reason} onChangeText={p.onReason} />
            <Button label={s.save} onPress={p.onCustom} disabled={p.busy} />
          </View>
        ) : null}
        {p.error ? <AppText variant="bodyStrong" color={colors.turmeric}>{s.err[p.error]}</AppText> : null}
      </ScrollView>

      <View style={[styles.bottom, { paddingBottom: bottom + 4 }]}>
        <Pressable accessibilityRole="button" accessibilityLabel={s.different} onPress={() => setOpen((v) => !v)} style={styles.link}><AppText variant="bodyStrong" color={colors.white}>{s.different}</AppText></Pressable>
        <View style={styles.pair}>
          <Pressable accessibilityRole="button" accessibilityLabel={s.receivedCash.replace('{amount}', amount)} accessibilityState={{ disabled: p.busy }} disabled={p.busy} onPress={() => p.onFull('cash')} style={[styles.btn, isUpi ? styles.btnGhost : styles.btnMain]}>
            <AppText variant="bodyStrong" color={isUpi ? colors.white : colors.text}>{s.receivedCash.replace('{amount}', amount)}</AppText>
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel={s.receivedUpi.replace('{amount}', amount)} accessibilityState={{ disabled: p.busy }} disabled={p.busy} onPress={() => p.onFull('upi')} style={[styles.btn, isUpi ? styles.btnMain : styles.btnGhost]}>
            <AppText variant="bodyStrong" color={isUpi ? colors.text : colors.white}>{s.receivedUpi.replace('{amount}', amount)}</AppText>
          </Pressable>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.headerGreen },
  doneBox: { justifyContent: 'center', padding: 24, gap: 16 },
  center: { textAlign: 'center' },
  doneIcon: { alignSelf: 'center', width: 80, height: 80, borderRadius: 40, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center' },
  body: { padding: 20, gap: 14 },
  qr: { backgroundColor: colors.white, borderRadius: 22, padding: 20, alignItems: 'center', gap: 10 },
  big: { fontFamily: FONT.title, fontSize: 38, lineHeight: 52, color: colors.text },
  shopName: { fontFamily: FONT.title, fontSize: 14, lineHeight: 19, letterSpacing: 1.5, color: colors.shopGreen },
  noteRow: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  flex: { flex: 1 },
  note: { lineHeight: 22 },
  form: { gap: 8 },
  bottom: { paddingHorizontal: 16, paddingTop: 8, gap: 6 },
  link: { minHeight: tap.min, alignItems: 'center', justifyContent: 'center' },
  pair: { gap: 10 },
  btn: { minHeight: 56, borderRadius: radii.button, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12 },
  btnMain: { backgroundColor: colors.turmeric },
  btnGhost: { borderWidth: 1.5, borderColor: colors.white },
});
