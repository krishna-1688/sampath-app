import { Image } from 'expo-image';
import { StatusBar, KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Switch, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, radii, shadows, tap, t, type Lang } from '@sampath/shared';
import { BottomBar } from '../../ui/BottomBar';
import { Field } from '../../ui/Field';
import { Header } from '../../ui/Header';
import { AppText, FONT } from '../../ui/Text';
import { Button } from '../../ui/Button';
import { Icon, type IconName } from '../../ui/Icon';
import { labelName } from '../address/labelName';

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
  /** Design 21: the photos taken, an Add page tile, where it goes and when. */
  photos?: string[];
  onAddPage?: () => void;
  address?: { label: string; line: string } | null;
  onChangeAddress?: () => void;
  slot?: string | null;
}

/** Design 21: choose what to do about a missing item, how to pay, add a note, and send. */
export function ListSendView(p: ListSendViewProps) {
  const all = t(p.lang);
  const s = all.listSend;
  const err = s.err as Record<string, string>;
  const insets = useSafeAreaInsets();
  if (p.sentOrderId !== null) {
    return (
      <View style={[styles.sent, { paddingTop: insets.top + 24 }]}>
        <StatusBar barStyle="dark-content" />
        <View style={styles.tick}><Icon name="check" size={36} color={colors.headerGreen} strokeWidth={3} /></View>
        <AppText accessibilityRole="header" style={styles.sentTitle}>{s.sentTitle}</AppText>
        <AppText style={styles.sentBody}>{s.sentBody}</AppText>
        {p.saveResult === 'saved' ? <AppText variant="bodyStrong" color={colors.shopGreen}>{all.monthly.saved}</AppText> : null}
        {p.saveResult === 'failed' ? <AppText variant="bodyStrong" color={colors.kumkum}>{all.monthly.saveFailed}</AppText> : null}
        <Button label={s.viewOrder} onPress={() => p.onViewOrder(p.sentOrderId!)} style={styles.full} />
      </View>
    );
  }
  const chip = (label: string, on: boolean, press: () => void) => (
    <Pressable key={label} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected: on }} onPress={press} style={[styles.chip, on && styles.chipOn]}>
      {on ? <Icon name="check" size={14} color={colors.shopGreen} strokeWidth={2.6} /> : null}
      <AppText style={[styles.chipText, on && styles.chipTextOn]}>{label}</AppText>
    </Pressable>
  );
  const row = (icon: IconName, title: string, sub: string | null, right?: React.ReactNode, children?: React.ReactNode, first = false) => (
    <View style={[styles.row, !first && styles.rowSep]}>
      <View style={styles.rowHead}>
        <View style={styles.rowIcon}><Icon name={icon} size={20} color={colors.shopGreen} /></View>
        <View style={styles.flex}>
          <AppText style={styles.rowTitle}>{title}</AppText>
          {sub ? <AppText style={styles.rowSub}>{sub}</AppText> : null}
        </View>
        {right}
      </View>
      {children}
    </View>
  );
  const photos = p.photos ?? [];
  return (
    <KeyboardAvoidingView behavior="padding" style={styles.page}>
      <Header safeTop title={s.title} subtitle={s.how} onBack={p.onBack} backLabel={s.back} />
      <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
        <View style={styles.card}>
          <View style={styles.cardHead}>
            <AppText style={[styles.sec, styles.flex]}>{s.photosTitle}</AppText>
            <AppText style={styles.rowSub}>{s.photos.replace('{n}', String(p.count))}</AppText>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.thumbs}>
            {photos.map((uri, i) => <Image key={uri} source={{ uri }} style={styles.thumb} contentFit="cover" accessibilityLabel={String(i + 1)} />)}
            {p.onAddPage ? (
              <Pressable accessibilityRole="button" accessibilityLabel={s.addPage} onPress={p.onAddPage} style={[styles.thumb, styles.addPage]}>
                <Icon name="plus" size={22} color={colors.shopGreen} strokeWidth={2.4} />
                <AppText style={styles.addText}>{s.addPage}</AppText>
              </Pressable>
            ) : null}
          </ScrollView>
          <AppText style={styles.label}>{s.noteTitle}<AppText style={styles.optional}>{` · ${s.optional}`}</AppText></AppText>
          <Field accessibilityLabel={s.note} placeholder={s.notePlaceholder} multiline numberOfLines={3} value={p.note} onChangeText={p.onNote} />
        </View>

        <View style={styles.card}>
          {p.address ? row('pin', labelName(p.lang, p.address.label), p.address.line, p.onChangeAddress ? (
            <Pressable accessibilityRole="button" accessibilityLabel={`${all.cartPage.change} ${labelName(p.lang, p.address.label)}`} onPress={p.onChangeAddress} style={styles.change}>
              <AppText style={styles.link}>{all.cartPage.change}</AppText>
            </Pressable>
          ) : undefined, undefined, true) : null}
          {p.slot ? row('clock', p.slot, s.listCutoff, undefined, undefined, !p.address) : null}
          {row('swap', s.missingRow, null, undefined, (
            <View style={styles.chips}>
              {chip(s.call, p.missing === 'call', () => p.onMissing('call'))}
              {chip(s.replace, p.missing === 'replace', () => p.onMissing('replace'))}
              {chip(s.remove, p.missing === 'remove', () => p.onMissing('remove'))}
            </View>
          ), !p.address && !p.slot)}
          {row('card', s.payDoor, null, undefined, (
            <View style={styles.chips}>
              {chip(s.cash, p.pay === 'cash', () => p.onPay('cash'))}
              {chip(s.upi, p.pay === 'upi', () => p.onPay('upi'))}
            </View>
          ))}
        </View>

        {p.onSaveMonthly ? (
          <View style={[styles.card, styles.toggle]}>
            <View style={styles.flex}>
              <AppText style={styles.rowTitle}>{all.monthly.saveToggle}</AppText>
            </View>
            <Switch accessibilityRole="switch" accessibilityLabel={all.monthly.saveToggle} value={!!p.saveMonthly} onValueChange={p.onSaveMonthly}
              trackColor={{ true: colors.shopGreen, false: colors.chipBorder }} thumbColor={colors.white} />
          </View>
        ) : null}
        {p.error ? <AppText variant="bodyStrong" color={colors.kumkum}>{err[p.error] ?? err.unknown}</AppText> : null}
      </ScrollView>
      <BottomBar>
        <Button label={p.busy ? s.sending : s.send} onPress={p.onSend} disabled={p.busy} />
      </BottomBar>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.page },
  flex: { flex: 1 },
  full: { alignSelf: 'stretch' },
  body: { padding: 16, gap: 14, paddingBottom: 24 },
  card: { backgroundColor: colors.white, borderRadius: radii.surface, boxShadow: shadows.card, padding: 16, gap: 12 },
  cardHead: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 8 },
  sec: { fontFamily: FONT.title, fontSize: 15, lineHeight: 21 },
  thumbs: { gap: 10 },
  thumb: { width: 84, height: 112, borderRadius: 12, backgroundColor: colors.iconBg },
  addPage: { borderWidth: 1.5, borderStyle: 'dashed', borderColor: colors.shopGreen, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center', gap: 4 },
  addText: { fontFamily: FONT.title, fontSize: 12, lineHeight: 17, color: colors.shopGreen },
  label: { fontFamily: FONT.title, fontSize: 14, lineHeight: 19, marginTop: 4 },
  optional: { fontSize: 13, color: colors.textMuted },
  row: { gap: 10, paddingVertical: 4 },
  rowSep: { borderTopWidth: 1, borderTopColor: colors.divider, paddingTop: 12 },
  rowHead: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  rowIcon: { width: 40, height: 40, borderRadius: 10, backgroundColor: colors.shopGreenTint, alignItems: 'center', justifyContent: 'center' },
  rowTitle: { fontFamily: FONT.title, fontSize: 15, lineHeight: 21 },
  rowSub: { fontSize: 12, lineHeight: 17, color: colors.textMuted },
  change: { minHeight: tap.min, justifyContent: 'center', paddingLeft: 8 },
  link: { fontFamily: FONT.title, fontSize: 14, lineHeight: 19, color: colors.shopGreen },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingLeft: 52 },
  chip: { minHeight: tap.min, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: radii.chip, borderWidth: 1, borderColor: colors.chipBorder, backgroundColor: colors.white },
  chipOn: { borderColor: colors.shopGreen, backgroundColor: colors.shopGreenTint },
  chipText: { fontSize: 14, lineHeight: 19, color: colors.text },
  chipTextOn: { fontFamily: FONT.bodyStrong, color: colors.shopGreen },
  toggle: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  sent: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 12, backgroundColor: colors.white },
  tick: { width: 72, height: 72, borderRadius: 36, backgroundColor: colors.turmeric, alignItems: 'center', justifyContent: 'center', marginBottom: 8 },
  sentTitle: { fontFamily: FONT.title, fontSize: 24, lineHeight: 33, textAlign: 'center' },
  sentBody: { fontSize: 15, lineHeight: 22, color: colors.textMuted, textAlign: 'center' },
});
