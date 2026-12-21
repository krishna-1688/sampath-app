import { Pressable, ScrollView, StyleSheet, Switch, TextInput, View } from 'react-native';
import { colors, radii, tap, t, type Lang } from '@sampath/shared';
import { AppText } from '../../ui/Text';
import { Button } from '../../ui/Button';

export type ListMissing = 'call' | 'replace' | 'remove';
export type ListPay = 'cash' | 'upi';
export interface ListSendViewProps {
  lang: Lang;
  count: number;
  note: string;
  missing: ListMissing;
  pay: ListPay;
  busy: boolean;
  error: string | null;
  sentOrderId: number | null;
  onNote: (v: string) => void;
  onMissing: (v: ListMissing) => void;
  onPay: (v: ListPay) => void;
  onSend: () => void;
  onBack: () => void;
  onViewOrder: (id: number) => void;
  /** Design 21 "Save as my monthly list". Without onSaveMonthly the switch is not shown. */
  saveMonthly?: boolean;
  onSaveMonthly?: (on: boolean) => void;
  saveResult?: 'saved' | 'failed' | null;
}

/** Design 21: choose what to do about a missing item, how to pay, add a note, and send. */
export function ListSendView(p: ListSendViewProps) {
  const s = t(p.lang).listSend;
  const err = s.err as Record<string, string>;
  if (p.sentOrderId !== null) {
    return (
      <View style={styles.screen}>
        <AppText variant="title" accessibilityRole="header">{s.sentTitle}</AppText>
        <AppText variant="body">{s.sentBody}</AppText>
        {p.saveResult === 'saved' ? <AppText variant="bodyStrong" color={colors.shopGreen}>{t(p.lang).monthly.saved}</AppText> : null}
        {p.saveResult === 'failed' ? <AppText variant="bodyStrong" color={colors.kumkum}>{t(p.lang).monthly.saveFailed}</AppText> : null}
        <Button label={s.viewOrder} onPress={() => p.onViewOrder(p.sentOrderId!)} />
      </View>
    );
  }
  const chip = (label: string, on: boolean, press: () => void) => (
    <Pressable key={label} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected: on }} onPress={press} style={[styles.chip, on && styles.chipOn]}>
      <AppText variant="bodyStrong" color={on ? colors.white : colors.shopGreen}>{label}</AppText>
    </Pressable>
  );
  return (
    <ScrollView contentContainerStyle={styles.screen}>
      <AppText variant="title" accessibilityRole="header">{s.title}</AppText>
      <AppText variant="bodyStrong">{s.photos.replace('{n}', String(p.count))}</AppText>
      <AppText variant="body" color={colors.textMuted}>{s.how}</AppText>
      <AppText variant="section">{s.missing}</AppText>
      <View style={styles.row}>
        {chip(s.call, p.missing === 'call', () => p.onMissing('call'))}
        {chip(s.replace, p.missing === 'replace', () => p.onMissing('replace'))}
        {chip(s.remove, p.missing === 'remove', () => p.onMissing('remove'))}
      </View>
      <AppText variant="section">{s.pay}</AppText>
      <View style={styles.row}>
        {chip(s.cash, p.pay === 'cash', () => p.onPay('cash'))}
        {chip(s.upi, p.pay === 'upi', () => p.onPay('upi'))}
      </View>
      {p.onSaveMonthly ? (
        <View style={styles.row}>
          <Switch accessibilityRole="switch" accessibilityLabel={t(p.lang).monthly.saveToggle} value={!!p.saveMonthly} onValueChange={p.onSaveMonthly} />
          <AppText variant="body">{t(p.lang).monthly.saveToggle}</AppText>
        </View>
      ) : null}
      <TextInput accessibilityLabel={s.note} placeholder={s.note} multiline numberOfLines={3} value={p.note} onChangeText={p.onNote} style={styles.input} />
      {p.error ? <AppText variant="bodyStrong" color={colors.kumkum}>{err[p.error] ?? err.unknown}</AppText> : null}
      <Button label={p.busy ? s.sending : s.send} onPress={p.onSend} disabled={p.busy} />
      <Button label={s.back} variant="secondary" onPress={p.onBack} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { padding: 16, gap: 12 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' },
  chip: { minHeight: tap.min, paddingHorizontal: 14, justifyContent: 'center', borderRadius: radii.chip, borderWidth: 1.5, borderColor: colors.shopGreen },
  chipOn: { backgroundColor: colors.shopGreen },
  input: { minHeight: 80, borderWidth: 1, borderColor: colors.border, borderRadius: radii.card, padding: 10, textAlignVertical: 'top' },
});
