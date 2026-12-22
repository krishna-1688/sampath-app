import { FlatList, KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { colors, pickName, radii, rupees, shadows, t, tags, tap, type Lang } from '@sampath/shared';
import type { Item, Quote } from '@sampath/api';
import { AppText, FONT } from '../../ui/Text';
import { Button } from '../../ui/Button';
import { Icon } from '../../ui/Icon';
import { Stepper } from '../../ui/Stepper';
import { EmptyState } from '../../ui/EmptyState';
import { BottomBar } from '../../ui/BottomBar';
import { Field } from '../../ui/Field';
import { Header } from '../../ui/Header';
import { Picture } from '../../ui/Picture';
import { ProductCard } from '../../ui/ProductGrid';
import { RadioMark } from '../../ui/RadioMark';
import { Skeleton } from '../../ui/Skeleton';
import { pressScale, tapHaptic, useReducedMotion } from '../../ui/press';
import { itemLabels } from '../../ui/itemLabels';
import { labelName } from '../address/labelName';
import { orderGap } from './orderGap';

export type MissingChoice = 'call' | 'replace' | 'remove';
export type PayMode = 'upi' | 'cash';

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
  /** "1 PM": the cut-off that keeps the shown slot; null once it has passed. */
  cutoff?: string | null;
  payMode?: PayMode;
  onPayMode?: (m: PayMode) => void;
  /** The address the order goes to; null when signed out or none saved yet. */
  address?: { label: string; line: string } | null;
  onChangeAddress?: () => void;
  onBack?: () => void;
  /** Photo of a product, from items this phone has already seen. */
  imageOf?: (productId: string) => string | null;
  /** Empty cart (14b): "Order by <b>1 PM</b> and it reaches you…", split so the time can be bold. */
  emptyNote?: { before: string; time: string; after: string } | null;
  /** Empty cart (14b): items from the last order; empty when signed out or none. */
  lastOrder?: Item[];
  onRepeatAll?: () => void;
}

const fill = (tpl: string, n: number | string) => tpl.replace('{n}', String(n));

/** Shopping bag with a smile (design 14b). */
function BagArt() {
  return (
    <Svg width={64} height={64} viewBox="0 0 64 64" fill="none">
      <Path d="M14 22h36l-3 32a4 4 0 0 1-4 4H21a4 4 0 0 1-4-4z" stroke={colors.shopGreen} strokeWidth={3} strokeLinejoin="round" />
      <Path d="M24 22v-4a8 8 0 0 1 16 0v4" stroke={colors.shopGreen} strokeWidth={3} strokeLinecap="round" />
      <Path d="M25 38c4 4 10 4 14 0" stroke={colors.turmeric} strokeWidth={3} strokeLinecap="round" />
    </Svg>
  );
}

export function CartView(p: CartViewProps) {
  const s = t(p.lang);
  const c = s.cartPage;
  const labels = itemLabels(p.lang);
  const reduced = useReducedMotion();

  const header = (sub?: string) => <Header safeTop title={c.title} subtitle={sub} onBack={p.onBack} backLabel={s.shell.back} />;

  if (p.empty) {
    const other = t(p.lang === 'ta' ? 'en' : 'ta').cartPage.emptyTitle;
    const last = p.lastOrder ?? [];
    return (
      <View style={styles.screen}>
        {header()}
        <ScrollView contentContainerStyle={styles.emptyBody}>
          <View style={styles.emptyTop}>
            <View style={styles.bag}><BagArt /></View>
            <AppText accessibilityRole="header" style={styles.emptyTitle}>{c.emptyTitle}</AppText>
            <AppText style={styles.emptyOther}>{other}</AppText>
            {p.emptyNote ? (
              <AppText style={styles.emptyNote}>
                {p.emptyNote.before}<AppText style={[styles.emptyNote, styles.bold]}>{p.emptyNote.time}</AppText>{p.emptyNote.after}
              </AppText>
            ) : <AppText style={styles.emptyNote}>{c.emptyBody}</AppText>}
          </View>
          <View style={styles.emptyBtns}>
            <Button label={c.browse} onPress={p.onBrowse} />
            <Button label={c.sendPhoto} variant="secondary" icon="camera" onPress={p.onAddList} />
          </View>
          {last.length > 0 ? (
            <View style={styles.gap10}>
              <View style={styles.secRow}>
                <AppText accessibilityRole="header" style={styles.sec}>{s.searchPage.lastOrder}</AppText>
                {p.onRepeatAll ? (
                  <Pressable accessibilityRole="button" accessibilityLabel={c.repeatAll} onPress={p.onRepeatAll} style={styles.link}>
                    <AppText style={styles.linkText}>{c.repeatAll}</AppText>
                  </Pressable>
                ) : null}
              </View>
              <FlatList horizontal showsHorizontalScrollIndicator={false} data={last} keyExtractor={(i) => i.id}
                ItemSeparatorComponent={() => <View style={styles.sep} />}
                renderItem={({ item }) => (
                  <View style={styles.cardBox}>
                    <ProductCard item={item} lang={p.lang} h={p} />
                  </View>
                )} />
            </View>
          ) : null}
        </ScrollView>
      </View>
    );
  }
  if (!p.quote) {
    return (
      <View style={styles.white}>
        {header()}
        {p.error ? <EmptyState title={c.quoteFailed} actionLabel={c.retry} onAction={p.onRetry} /> : <View style={styles.wait}><Skeleton rows={5} rowHeight={84} /></View>}
      </View>
    );
  }
  const q = p.quote;
  const anyUnavailable = q.lines.some((l) => !l.available);
  const gap = orderGap(p.lang, q);
  const needsLocation = !q.zone;
  const payMode = p.payMode ?? 'upi';
  const payLabel = payMode === 'upi' ? c.payUpi : c.payCash;

  // One decision about the main button, in the order the customer has to deal with things.
  let cta: { label: string; disabled: boolean; onPress: () => void };
  if (!p.signedIn) cta = { label: c.loginToOrder, disabled: false, onPress: p.onLogin };
  else if (q.below_min) cta = { label: gap.title ?? s.checkout, disabled: true, onPress: p.onPlace };
  else cta = { label: s.checkout, disabled: !p.missing || anyUnavailable, onPress: p.onPlace };
  const placeReady = p.signedIn && !q.below_min;

  const options: [MissingChoice, string][] = [['call', c.missCall], ['replace', c.missReplace], ['remove', c.missRemove]];
  const pays: [PayMode, string, string][] = [['upi', c.payUpi, c.payUpiHint], ['cash', c.payCash, c.payCashHint]];
  const progress = q.free_delivery_gap > 0 ? Math.round((q.subtotal / (q.subtotal + q.free_delivery_gap)) * 100) : 100;
  const deliverTo = p.address ? c.deliverTo.replace('{label}', labelName(p.lang, p.address.label)) : '';

  return (
    <KeyboardAvoidingView behavior="padding" style={styles.screen}>
        {header(`${fill(c.items, q.lines.length)}${q.savings_vs_mrp > 0 ? ` · ${fill(c.save, q.savings_vs_mrp)}` : ''}`)}
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <View style={[styles.card, styles.slot]}>
          <View style={styles.slotIcon}><Icon name="clock" size={22} color={colors.shopGreen} /></View>
          <View style={styles.flex}>
            <AppText style={styles.slotTitle}>{p.arrives}</AppText>
            {p.cutoff ? <AppText style={styles.small}>{c.keepSlot.replace('{time}', p.cutoff)}</AppText> : null}
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel={c.change} onPress={p.onChangeSlot} style={styles.link}>
            <AppText style={styles.linkText}>{c.change}</AppText>
          </Pressable>
        </View>

        {!needsLocation ? (
          <View style={styles.free}>
            <View style={styles.freeRow}>
              {q.free_delivery_gap > 0 ? null : <Icon name="check" size={18} color={colors.shopGreen} strokeWidth={2.6} />}
              <AppText style={styles.freeText}>
                {q.free_delivery_gap > 0 ? s.shell.cart.moreForFree.replace('{amount}', rupees(q.free_delivery_gap)) : c.freeUnlocked}
              </AppText>
            </View>
            <View style={styles.track}><View style={[styles.fill, { width: `${progress}%` }]} /></View>
          </View>
        ) : null}

        <View style={styles.card}>
          {q.lines.map((l, i) => {
            const img = p.imageOf?.(l.product_id) ?? null;
            const other = pickName(l, p.lang === 'ta' ? 'en' : 'ta');
            return (
              <View key={l.variant_id} style={[styles.line, i > 0 && styles.lineSep, !l.available && styles.dim]}>
                <Picture uri={img} name={l.name_en} glyph={28} style={styles.thumb} />
                <View style={styles.flex}>
                  <AppText style={styles.lineName} numberOfLines={2}>{pickName(l, p.lang)}</AppText>
                  <AppText style={styles.small} numberOfLines={1}>{`${other} · ${l.size}`}</AppText>
                  {l.available ? (
                    <View style={styles.priceRow}>
                      <AppText style={styles.linePrice}>{rupees(l.line_total)}</AppText>
                      {l.mrp > l.price ? <AppText style={styles.strike}>{rupees(l.mrp * l.qty)}</AppText> : null}
                    </View>
                  ) : <AppText variant="small" color={colors.kumkum}>{c.unavailable}</AppText>}
                </View>
                {l.available ? (
                  <Stepper value={l.qty} max={99} onChange={(n) => p.onChange(l.variant_id, n)} onRemove={() => p.onRemove(l.variant_id)} labels={labels.stepper} />
                ) : (
                  <Pressable accessibilityRole="button" accessibilityLabel={`${s.item.decrease} ${pickName(l, p.lang)}`} onPress={() => p.onRemove(l.variant_id)} style={styles.link}>
                    <Icon name="close" size={20} color={colors.kumkum} />
                  </Pressable>
                )}
              </View>
            );
          })}
          <View style={styles.addRow}>
            <Pressable accessibilityRole="button" accessibilityLabel={c.addMore} onPress={p.onAddMore} style={styles.addLink}>
              <Icon name="plus" size={18} color={colors.shopGreen} strokeWidth={2.4} />
              <AppText style={styles.linkText} numberOfLines={1}>{c.addMore}</AppText>
            </Pressable>
            <Pressable accessibilityRole="button" accessibilityLabel={c.addList} onPress={p.onAddList} style={styles.addLink}>
              <Icon name="camera" size={18} color={colors.shopGreen} />
              <AppText style={styles.linkText} numberOfLines={1}>{c.addList}</AppText>
            </Pressable>
          </View>
        </View>

        {p.suggestions.length > 0 ? (
          <View style={styles.gap10}>
            <AppText accessibilityRole="header" style={styles.sec}>{c.alsoAdd}</AppText>
            <FlatList horizontal showsHorizontalScrollIndicator={false} data={p.suggestions} keyExtractor={(i) => i.id}
              ItemSeparatorComponent={() => <View style={styles.sep} />}
              renderItem={({ item }) => (
                <View style={styles.cardBox}>
                  <ProductCard item={item} lang={p.lang} h={p} />
                </View>
              )} />
          </View>
        ) : null}

        <View style={styles.card} accessibilityRole="radiogroup">
          <AppText accessibilityRole="header" style={styles.sec}>{c.missingTitle}</AppText>
          {options.map(([key, label], i) => (
            <Pressable key={key} accessibilityRole="radio" accessibilityLabel={label} accessibilityState={{ checked: p.missing === key }}
              onPress={() => p.onMissing(key)} style={[styles.opt, i > 0 && styles.lineSep]}>
              <RadioMark on={p.missing === key} />
              <AppText style={styles.optText}>{label}</AppText>
            </Pressable>
          ))}
        </View>

        <View style={styles.card}>
          <AppText style={styles.sec}>{c.noteLabel}</AppText>
          <Field accessibilityLabel={c.noteLabel} value={p.note} onChangeText={p.onNote} placeholder={c.notePlaceholder} multiline />
        </View>

        <View style={styles.card}>
          <AppText accessibilityRole="header" style={styles.sec}>{c.billTitle}</AppText>
          <View style={styles.bill}>
            <AppText style={styles.billKey}>{c.itemsTotal}</AppText>
            <View style={styles.priceRow}>
              {q.mrp_total > q.subtotal ? <AppText style={styles.strike}>{rupees(q.mrp_total)}</AppText> : null}
              <AppText style={styles.billVal}>{rupees(q.subtotal)}</AppText>
            </View>
          </View>
          <View style={styles.bill}>
            <AppText style={styles.billKey}>{c.deliveryFee}</AppText>
            <AppText style={[styles.billVal, { color: needsLocation ? colors.textMuted : q.delivery_fee === 0 ? colors.shopGreen : colors.text }]}>
              {needsLocation ? c.afterLocation : q.delivery_fee === 0 ? c.free : rupees(q.delivery_fee)}
            </AppText>
          </View>
          <View style={[styles.bill, styles.total]}>
            <AppText style={styles.totalText}>{c.toPay}</AppText>
            <AppText style={styles.totalText}>{rupees(q.total)}</AppText>
          </View>
          {q.savings_vs_mrp > 0 ? (
            <View style={styles.saveBox}><AppText style={styles.saveText}>{c.savedOnOrder.replace('{n}', rupees(q.savings_vs_mrp))}</AppText></View>
          ) : null}
          <AppText style={styles.small}>{c.estimate}</AppText>
        </View>

        <View style={styles.card} accessibilityRole="radiogroup">
          <AppText accessibilityRole="header" style={styles.sec}>{c.payTitle}</AppText>
          {pays.map(([key, label, hint], i) => (
            <Pressable key={key} accessibilityRole="radio" accessibilityLabel={label} accessibilityState={{ checked: payMode === key }}
              onPress={() => p.onPayMode?.(key)} style={[styles.opt, i > 0 && styles.lineSep]}>
              <RadioMark on={payMode === key} />
              <View style={styles.flex}>
                <AppText style={styles.optText}>{label}</AppText>
                <AppText style={styles.small}>{hint}</AppText>
              </View>
            </Pressable>
          ))}
        </View>

        <AppText style={styles.footNote}>{c.changeUntil}</AppText>
      </ScrollView>

      <BottomBar style={styles.bar}>
        {p.address ? (
          <View style={styles.addr}>
            <View style={styles.addrIcon}><Icon name="pin" size={20} color={colors.shopGreen} /></View>
            <View style={styles.flex}>
              <AppText style={styles.addrTitle} numberOfLines={1}>{deliverTo}</AppText>
              <AppText style={styles.small} numberOfLines={1}>{p.address.line}</AppText>
            </View>
            <Pressable accessibilityRole="button" accessibilityLabel={`${c.change} ${deliverTo}`} onPress={p.onChangeAddress} style={styles.link}>
              <AppText style={styles.linkText}>{c.change}</AppText>
            </Pressable>
          </View>
        ) : null}
        {!needsLocation && (gap.title || gap.note) ? (
          <View style={[styles.gapBox, gap.title ? styles.gapBelow : null]}>
            <Icon name={gap.title ? 'bag' : 'truck'} size={16} color={gap.title ? colors.creamInk : colors.shopGreen} strokeWidth={2.4} />
            <View style={styles.flex}>
              {gap.note ? <AppText color={gap.title ? colors.creamText : colors.headerGreen} style={styles.gapNote}>{gap.note}</AppText> : null}
            </View>
          </View>
        ) : null}
        {placeReady ? (
          <Pressable accessibilityRole="button" accessibilityLabel={cta.label} accessibilityState={{ disabled: cta.disabled }} disabled={cta.disabled}
            onPress={() => { tapHaptic(); cta.onPress(); }} style={(st) => [styles.place, cta.disabled && styles.placeOff, pressScale(reduced, st)]}>
            <View>
              <AppText style={styles.placeTotal}>{rupees(q.total)}</AppText>
              <AppText style={styles.placeSub}>{`${c.payAtDoorShort} · ${payLabel}`}</AppText>
            </View>
            <View style={styles.placeRight}>
              <AppText style={styles.placeText}>{cta.label}</AppText>
              <Icon name="chevronRight" size={20} color={colors.white} strokeWidth={2.6} />
            </View>
          </Pressable>
        ) : (
          <Button label={cta.label} onPress={cta.onPress} disabled={cta.disabled} />
        )}
      </BottomBar>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.page },
  white: { flex: 1, backgroundColor: colors.white },
  flex: { flex: 1 },
  wait: { padding: 16 },
  content: { padding: 16, gap: 14, paddingBottom: 28 },
  card: { backgroundColor: colors.white, borderRadius: radii.surface, padding: 16, gap: 8, boxShadow: shadows.card },
  slot: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  slotIcon: { width: tap.min, height: tap.min, borderRadius: 12, backgroundColor: tags.free.bg, alignItems: 'center', justifyContent: 'center' },
  slotTitle: { fontFamily: FONT.title, fontSize: 16, lineHeight: 22 },
  small: { fontSize: 12, lineHeight: 17, color: colors.textMuted },
  link: { minHeight: tap.min, minWidth: tap.min, justifyContent: 'center', alignItems: 'center' },
  linkText: { fontFamily: FONT.title, fontSize: 14, lineHeight: 20, color: colors.shopGreen },
  free: { backgroundColor: tags.free.bg, borderRadius: 14, padding: 12, gap: 8 },
  gapBox: { flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 7, backgroundColor: tags.free.bg },
  gapBelow: { backgroundColor: colors.cream },
  gapNote: { fontFamily: FONT.bodyStrong, fontSize: 12.5, lineHeight: 18 },
  freeRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  freeText: { flex: 1, fontFamily: FONT.title, fontSize: 13, lineHeight: 18, color: colors.headerGreen },
  track: { height: 6, borderRadius: 3, backgroundColor: colors.white, overflow: 'hidden' },
  fill: { height: 6, borderRadius: 3, backgroundColor: colors.shopGreen },
  line: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
  lineSep: { borderTopWidth: 1, borderTopColor: colors.divider },
  thumb: { width: 58, height: 58, borderRadius: 14 },
  lineName: { fontSize: 14, lineHeight: 20, fontFamily: FONT.bodyStrong },
  priceRow: { flexDirection: 'row', alignItems: 'baseline', gap: 6 },
  linePrice: { fontFamily: FONT.title, fontSize: 15, lineHeight: 21 },
  strike: { fontSize: 12, lineHeight: 16, color: colors.textMuted, textDecorationLine: 'line-through' },
  dim: { opacity: 0.55 },
  addRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: 16, borderTopWidth: 1, borderTopColor: colors.divider, paddingTop: 4 },
  addLink: { minHeight: tap.min, flexDirection: 'row', alignItems: 'center', gap: 6 },
  gap10: { gap: 10 },
  sec: { fontFamily: FONT.title, fontSize: 17, lineHeight: 24 },
  opt: { minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 6 },
  optText: { flexShrink: 1, fontSize: 14, lineHeight: 20 },
  bill: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', paddingVertical: 4 },
  billKey: { fontSize: 14, lineHeight: 20, color: colors.textChip },
  billVal: { fontSize: 14, lineHeight: 19, fontFamily: FONT.bodyStrong },
  total: { borderTopWidth: 1, borderTopColor: colors.chipBorder, borderStyle: 'dashed', marginTop: 6, paddingTop: 10 },
  totalText: { fontFamily: FONT.title, fontSize: 18, lineHeight: 25 },
  saveBox: { backgroundColor: tags.free.bg, borderRadius: 10, padding: 10 },
  saveText: { fontFamily: FONT.title, fontSize: 13, lineHeight: 18, color: colors.headerGreen },
  footNote: { textAlign: 'center', fontSize: 12, lineHeight: 16, color: colors.textMuted },
  sep: { width: 14 },
  emptyBody: { padding: 16, gap: 22, paddingBottom: 28 },
  emptyTop: { alignItems: 'center', gap: 6, paddingTop: 20 },
  bag: { width: 124, height: 124, borderRadius: 62, backgroundColor: tags.free.bg, alignItems: 'center', justifyContent: 'center', marginBottom: 14 },
  emptyTitle: { fontFamily: FONT.title, fontSize: 22, lineHeight: 30, textAlign: 'center' },
  emptyOther: { fontSize: 14, lineHeight: 20, color: colors.textMuted, textAlign: 'center' },
  emptyNote: { fontSize: 13, lineHeight: 20, color: colors.textMuted, textAlign: 'center', paddingHorizontal: 8 },
  bold: { fontFamily: FONT.bodyStrong, color: colors.text },
  emptyBtns: { gap: 10 },
  secRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  cardBox: { width: 146 },
  bar: { borderTopLeftRadius: 20, borderTopRightRadius: 20 },
  addr: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  addrIcon: { width: 36, height: 36, borderRadius: 10, backgroundColor: colors.iconBg, alignItems: 'center', justifyContent: 'center' },
  addrTitle: { fontSize: 14, lineHeight: 18, fontFamily: FONT.bodyStrong },
  place: { minHeight: 58, borderRadius: radii.card, backgroundColor: colors.shopGreen, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 18 },
  placeOff: { opacity: 0.45 },
  placeTotal: { fontFamily: FONT.title, fontSize: 19, lineHeight: 26, color: colors.white },
  placeSub: { fontFamily: FONT.title, fontSize: 11, lineHeight: 16, letterSpacing: 0.4, color: colors.onGreenSoft },
  placeRight: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  placeText: { fontFamily: FONT.title, fontSize: 17, lineHeight: 23, color: colors.white },
});
