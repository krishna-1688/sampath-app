import { FlatList, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { Image } from 'expo-image';
import Svg, { Path } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, pickName, radii, rupees, t, tags, tap, type Lang } from '@sampath/shared';
import type { Item, Quote } from '@sampath/api';
import { AppText, FONT } from '../../ui/Text';
import { Button } from '../../ui/Button';
import { Icon } from '../../ui/Icon';
import { Stepper } from '../../ui/Stepper';
import { EmptyState } from '../../ui/EmptyState';
import { ItemCard } from '../../ui/ItemCard';
import { itemLabels } from '../../ui/itemLabels';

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

function Radio({ on }: { on: boolean }) {
  return <View style={[styles.radio, on && styles.radioOn]}>{on ? <View style={styles.radioDot} /> : null}</View>;
}

export function CartView(p: CartViewProps) {
  const s = t(p.lang);
  const c = s.cartPage;
  const labels = itemLabels(p.lang);
  const insets = useSafeAreaInsets();

  const header = (sub?: string) => (
    <View style={styles.header}>
      <Pressable accessibilityRole="button" accessibilityLabel={s.shell.back} onPress={p.onBack} style={styles.iconBtn}>
        <Icon name="back" size={22} strokeWidth={2.2} />
      </Pressable>
      <View style={styles.flex}>
        <AppText accessibilityRole="header" style={styles.title}>{c.title}</AppText>
        {sub ? <AppText style={styles.sub}>{sub}</AppText> : null}
      </View>
    </View>
  );

  if (p.empty) {
    const other = t(p.lang === 'ta' ? 'en' : 'ta').cartPage.emptyTitle;
    const last = p.lastOrder ?? [];
    return (
      <View style={styles.screen}>
        <View style={[styles.headerWrap, { paddingTop: insets.top }]}>{header()}</View>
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
            <Pressable accessibilityRole="button" accessibilityLabel={c.sendPhoto} onPress={p.onAddList} style={styles.photoBtn}>
              <Icon name="camera" size={18} color={colors.shopGreen} />
              <AppText style={[styles.linkText, styles.shrink]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>{c.sendPhoto}</AppText>
            </Pressable>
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
                    <ItemCard item={item} lang={p.lang} qty={p.qtyOf(item.suggested_variant_id ?? item.variants[0]?.id ?? '')} labels={labels}
                      onPress={p.onOpenProduct} onAdd={p.onAdd} onChange={p.onChange} onRemove={p.onRemove} onOpenSizes={p.onOpenSizes} onNotify={p.onNotify} />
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
      <View style={[styles.white, { paddingTop: insets.top }]}>
        {header()}
        {p.error ? <EmptyState title={c.quoteFailed} actionLabel={c.retry} onAction={p.onRetry} /> : null}
      </View>
    );
  }
  const q = p.quote;
  const anyUnavailable = q.lines.some((l) => !l.available);
  const gap = Math.max(0, q.min_order - q.subtotal);
  const needsLocation = !q.zone;
  const payMode = p.payMode ?? 'upi';
  const payLabel = payMode === 'upi' ? c.payUpi : c.payCash;

  // One decision about the main button, in the order the customer has to deal with things.
  let cta: { label: string; disabled: boolean; onPress: () => void };
  if (!p.signedIn) cta = { label: c.loginToOrder, disabled: false, onPress: p.onLogin };
  else if (q.below_min) cta = { label: fill(c.needMore, gap), disabled: true, onPress: p.onPlace };
  else cta = { label: s.checkout, disabled: !p.missing || anyUnavailable, onPress: p.onPlace };
  const placeReady = p.signedIn && !q.below_min;

  const options: [MissingChoice, string][] = [['call', c.missCall], ['replace', c.missReplace], ['remove', c.missRemove]];
  const pays: [PayMode, string, string][] = [['upi', c.payUpi, c.payUpiHint], ['cash', c.payCash, c.payCashHint]];
  const progress = q.free_delivery_gap > 0 ? Math.round((q.subtotal / (q.subtotal + q.free_delivery_gap)) * 100) : 100;
  const deliverTo = p.address ? c.deliverTo.replace('{label}', p.address.label) : '';

  return (
    <View style={styles.screen}>
      <View style={[styles.headerWrap, { paddingTop: insets.top }]}>
        {header(`${fill(c.items, q.lines.length)}${q.savings_vs_mrp > 0 ? ` · ${fill(c.save, q.savings_vs_mrp)}` : ''}`)}
      </View>
      <ScrollView contentContainerStyle={styles.content}>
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
                <View style={styles.thumb}>{img ? <Image source={{ uri: img }} style={StyleSheet.absoluteFill} contentFit="cover" /> : null}</View>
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
                  <ItemCard item={item} lang={p.lang} qty={p.qtyOf(item.suggested_variant_id ?? item.variants[0]?.id ?? '')} labels={labels}
                    onPress={p.onOpenProduct} onAdd={p.onAdd} onChange={p.onChange} onRemove={p.onRemove} onOpenSizes={p.onOpenSizes} onNotify={p.onNotify} />
                </View>
              )} />
          </View>
        ) : null}

        <View style={styles.card} accessibilityRole="radiogroup">
          <AppText accessibilityRole="header" style={styles.sec}>{c.missingTitle}</AppText>
          {options.map(([key, label], i) => (
            <Pressable key={key} accessibilityRole="radio" accessibilityLabel={label} accessibilityState={{ checked: p.missing === key }}
              onPress={() => p.onMissing(key)} style={[styles.opt, i > 0 && styles.lineSep]}>
              <Radio on={p.missing === key} />
              <AppText style={styles.optText}>{label}</AppText>
            </Pressable>
          ))}
        </View>

        <View style={styles.card}>
          <AppText style={styles.sec}>{c.noteLabel}</AppText>
          <TextInput accessibilityLabel={c.noteLabel} value={p.note} onChangeText={p.onNote} placeholder={c.notePlaceholder} placeholderTextColor={colors.textMuted} multiline style={styles.note} />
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
              <Radio on={payMode === key} />
              <View style={styles.flex}>
                <AppText style={styles.optText}>{label}</AppText>
                <AppText style={styles.small}>{hint}</AppText>
              </View>
            </Pressable>
          ))}
        </View>

        <AppText style={styles.footNote}>{c.changeUntil}</AppText>
      </ScrollView>

      <View style={[styles.bar, { paddingBottom: 12 + insets.bottom }]}>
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
        {placeReady ? (
          <Pressable accessibilityRole="button" accessibilityLabel={cta.label} accessibilityState={{ disabled: cta.disabled }} disabled={cta.disabled}
            onPress={cta.onPress} style={[styles.place, cta.disabled && styles.placeOff]}>
            <View>
              <AppText style={styles.placeTotal}>{rupees(q.total)}</AppText>
              <AppText style={styles.placeSub}>{`${c.payAtDoorShort} · ${payLabel}`}</AppText>
            </View>
            <View style={styles.placeRight}>
              <AppText style={styles.placeText}>{cta.label}</AppText>
              <Icon name="chevronRight" size={20} color={colors.white} strokeWidth={2.4} />
            </View>
          </Pressable>
        ) : (
          <Button label={cta.label} onPress={cta.onPress} disabled={cta.disabled} />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.page },
  white: { flex: 1, backgroundColor: colors.white },
  flex: { flex: 1 },
  headerWrap: { backgroundColor: colors.white, borderBottomWidth: 1, borderBottomColor: colors.divider },
  header: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 6, paddingHorizontal: 4 },
  iconBtn: { width: tap.min, height: tap.min, alignItems: 'center', justifyContent: 'center' },
  title: { fontFamily: FONT.title, fontSize: 20, lineHeight: 24 },
  sub: { fontFamily: FONT.title, fontSize: 12, lineHeight: 16, color: colors.shopGreen },
  content: { padding: 12, gap: 12, paddingBottom: 200 },
  card: { backgroundColor: colors.white, borderRadius: radii.surface, padding: 14, gap: 6 },
  slot: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  slotIcon: { width: tap.min, height: tap.min, borderRadius: 12, backgroundColor: tags.free.bg, alignItems: 'center', justifyContent: 'center' },
  slotTitle: { fontFamily: FONT.title, fontSize: 16, lineHeight: 20 },
  small: { fontSize: 12, lineHeight: 16, color: colors.textMuted },
  link: { minHeight: tap.min, minWidth: tap.min, justifyContent: 'center', alignItems: 'center' },
  linkText: { fontFamily: FONT.title, fontSize: 14, lineHeight: 20, color: colors.shopGreen },
  free: { backgroundColor: tags.free.bg, borderRadius: 14, padding: 12, gap: 8 },
  freeRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  freeText: { flex: 1, fontFamily: FONT.title, fontSize: 13, lineHeight: 18, color: colors.headerGreen },
  track: { height: 6, borderRadius: 3, backgroundColor: colors.white, overflow: 'hidden' },
  fill: { height: 6, borderRadius: 3, backgroundColor: colors.shopGreen },
  line: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
  lineSep: { borderTopWidth: 1, borderTopColor: colors.divider },
  thumb: { width: 56, height: 56, borderRadius: 12, overflow: 'hidden', backgroundColor: colors.iconBg },
  lineName: { fontSize: 14, lineHeight: 18, fontWeight: '600' },
  priceRow: { flexDirection: 'row', alignItems: 'baseline', gap: 6 },
  linePrice: { fontFamily: FONT.title, fontSize: 15, lineHeight: 20 },
  strike: { fontSize: 12, lineHeight: 16, color: colors.textMuted, textDecorationLine: 'line-through' },
  dim: { opacity: 0.55 },
  addRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: 16, borderTopWidth: 1, borderTopColor: colors.divider, paddingTop: 4 },
  addLink: { minHeight: tap.min, flexDirection: 'row', alignItems: 'center', gap: 6 },
  gap10: { gap: 10 },
  sec: { fontFamily: FONT.title, fontSize: 18, lineHeight: 22 },
  opt: { minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 6 },
  optText: { fontSize: 14, lineHeight: 19 },
  radio: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: colors.chipBorder, alignItems: 'center', justifyContent: 'center' },
  radioOn: { borderColor: colors.shopGreen },
  radioDot: { width: 11, height: 11, borderRadius: 6, backgroundColor: colors.shopGreen },
  note: { minHeight: 64, borderWidth: 1, borderColor: colors.chipBorder, borderRadius: radii.buttonSecondary, padding: 12, fontSize: 14, color: colors.text, textAlignVertical: 'top' },
  bill: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', paddingVertical: 4 },
  billKey: { fontSize: 14, lineHeight: 19 },
  billVal: { fontSize: 14, lineHeight: 19, fontWeight: '700' },
  total: { borderTopWidth: 1, borderTopColor: colors.chipBorder, borderStyle: 'dashed', marginTop: 6, paddingTop: 10 },
  totalText: { fontFamily: FONT.title, fontSize: 18, lineHeight: 22 },
  saveBox: { backgroundColor: tags.free.bg, borderRadius: 10, padding: 10 },
  saveText: { fontFamily: FONT.title, fontSize: 13, lineHeight: 18, color: colors.headerGreen },
  footNote: { textAlign: 'center', fontSize: 12, lineHeight: 16, color: colors.textMuted },
  sep: { width: 8 },
  emptyBody: { padding: 16, gap: 20, paddingBottom: 120 },
  emptyTop: { alignItems: 'center', gap: 6, paddingTop: 20 },
  bag: { width: 124, height: 124, borderRadius: 62, backgroundColor: tags.free.bg, alignItems: 'center', justifyContent: 'center', marginBottom: 14 },
  emptyTitle: { fontFamily: FONT.title, fontSize: 22, lineHeight: 28, textAlign: 'center' },
  emptyOther: { fontSize: 14, lineHeight: 20, color: colors.textMuted, textAlign: 'center' },
  emptyNote: { fontSize: 13, lineHeight: 20, color: colors.textMuted, textAlign: 'center', paddingHorizontal: 8 },
  bold: { fontWeight: '700', color: colors.text },
  emptyBtns: { gap: 10 },
  shrink: { flexShrink: 1 },
  photoBtn: { minHeight: 50, paddingHorizontal: 16, borderRadius: radii.card, borderWidth: 1.5, borderColor: colors.shopGreen, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: colors.white },
  secRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  cardBox: { width: 140 },
  bar: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 12, paddingTop: 10, gap: 10, backgroundColor: colors.white, borderTopWidth: 1, borderTopColor: colors.border },
  addr: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  addrIcon: { width: 36, height: 36, borderRadius: 10, backgroundColor: colors.iconBg, alignItems: 'center', justifyContent: 'center' },
  addrTitle: { fontSize: 14, lineHeight: 18, fontWeight: '700' },
  place: { minHeight: 60, borderRadius: radii.card, backgroundColor: colors.shopGreen, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 18 },
  placeOff: { opacity: 0.45 },
  placeTotal: { fontFamily: FONT.title, fontSize: 19, lineHeight: 23, color: colors.white },
  placeSub: { fontFamily: FONT.title, fontSize: 11, lineHeight: 14, letterSpacing: 0.4, color: colors.onGreenSoft },
  placeRight: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  placeText: { fontFamily: FONT.title, fontSize: 17, lineHeight: 22, color: colors.white },
});
