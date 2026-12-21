import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, View, StatusBar } from 'react-native';
import { colors, radii, rupees, t, tap, type Lang } from '@sampath/shared';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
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
  const insets = useSafeAreaInsets();

  if (p.result) {
    return (
      <View style={[styles.screen, styles.doneBox]}>
        <AppText variant="section" color={colors.white} style={styles.center}>{p.result === 'sent' ? s.sent : p.result === 'queued' ? s.queued : s.rejected}</AppText>
        <Button label={s.backToRun} onPress={p.onDone} />
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <StatusBar barStyle="light-content" />
      <View style={[styles.headRow, { paddingTop: insets.top }]}>
        <Pressable accessibilityRole="button" accessibilityLabel={s.back} onPress={p.onBack} style={styles.back}>
          <Icon name="back" size={22} color={colors.white} strokeWidth={2.2} />
        </Pressable>
        <AppText style={styles.headTitle} accessibilityRole="header">{s.title}</AppText>
      </View>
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
            <TextInput accessibilityLabel={s.upiAmount} placeholder={s.upiAmount} keyboardType="decimal-pad" value={p.upi} onChangeText={p.onUpi} style={styles.input} />
            <TextInput accessibilityLabel={s.cashAmount} placeholder={s.cashAmount} keyboardType="decimal-pad" value={p.cash} onChangeText={p.onCash} style={styles.input} />
            <TextInput accessibilityLabel={s.reason} placeholder={s.reason} value={p.reason} onChangeText={p.onReason} style={styles.input} />
            <Button label={s.save} onPress={p.onCustom} disabled={p.busy} />
          </View>
        ) : null}
        {p.error ? <AppText variant="bodyStrong" color={colors.turmeric}>{s.err[p.error]}</AppText> : null}
      </ScrollView>

      <View style={[styles.bottom, { paddingBottom: 12 + insets.bottom }]}>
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
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.shopGreen },
  doneBox: { justifyContent: 'center', padding: 24, gap: 16 },
  center: { textAlign: 'center' },
  back: { width: tap.min, height: tap.min, alignItems: 'center', justifyContent: 'center' },
  body: { padding: 20, gap: 14 },
  qr: { backgroundColor: colors.white, borderRadius: 22, padding: 20, alignItems: 'center', gap: 10 },
  big: { fontFamily: FONT.title, fontSize: 38, lineHeight: 46, color: colors.text },
  shopName: { fontFamily: FONT.title, fontSize: 14, lineHeight: 19, letterSpacing: 1.5, color: colors.shopGreen },
  headRow: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingLeft: 4, paddingRight: 16 },
  headTitle: { flex: 1, fontFamily: FONT.title, fontSize: 18, lineHeight: 24, color: colors.white },
  noteRow: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  flex: { flex: 1 },
  note: { lineHeight: 22 },
  form: { gap: 8 },
  input: { minHeight: tap.min, backgroundColor: colors.white, borderRadius: radii.image, paddingHorizontal: 12 },
  bottom: { paddingHorizontal: 16, paddingTop: 8, gap: 6 },
  link: { minHeight: tap.min, alignItems: 'center', justifyContent: 'center' },
  pair: { gap: 10 },
  btn: { minHeight: 56, borderRadius: radii.button, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12 },
  btnMain: { backgroundColor: colors.turmeric },
  btnGhost: { borderWidth: 1.5, borderColor: colors.white },
});
