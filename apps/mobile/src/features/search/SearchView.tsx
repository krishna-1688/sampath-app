import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { Image } from 'expo-image';
import { colors, pickName, rupees, t, tags, tap, type Lang } from '@sampath/shared';
import type { Item, Suggest } from '@sampath/api';
import { AppText, FONT } from '../../ui/Text';
import { Icon } from '../../ui/Icon';

export interface SearchViewProps {
  lang: Lang;
  query: string;
  onQuery: (q: string) => void;
  recents: string[];
  suggestions: Suggest | null;
  error: boolean;
  onSubmit: (q: string) => void;
  onOpenProduct: (id: string) => void;
  onOpenCategory: (id: number) => void;
  onBack: () => void;
  onClearRecents: () => void;
  /** Items from the customer's past orders (home feed "buy again"); empty when signed out. */
  lastOrder?: Item[];
  onAdd?: (variantId: string) => void;
  onOpenSizes?: (productId: string) => void;
  onSendList?: () => void;
}

const LAST_ORDER_ROWS = 3;

// Search (design 10). "Often bought this week" waits for a popularity source (OQ-52).
export function SearchView(p: SearchViewProps) {
  const all = t(p.lang);
  const s = all.searchPage;
  const typing = !!p.query.trim();
  const row = (key: string, label: string, onPress: () => void, hint?: string) => (
    <Pressable key={key} accessibilityRole="button" accessibilityLabel={hint ? `${label} ${hint}` : label} onPress={onPress} style={styles.row}>
      <AppText variant="body">{label}</AppText>
      {hint ? <AppText variant="small" color={colors.textMuted}>{hint}</AppText> : null}
    </Pressable>
  );
  const lastOrder = (p.lastOrder ?? []).slice(0, LAST_ORDER_ROWS);
  return (
    <View style={styles.screen}>
      <View style={styles.top}>
        <Pressable accessibilityRole="button" accessibilityLabel={s.back} onPress={p.onBack} style={styles.back}>
          <Icon name="back" size={22} strokeWidth={2.2} />
        </Pressable>
        <View style={styles.field}>
          <Icon name="search" size={20} color={colors.textMuted} />
          <TextInput accessibilityLabel={s.placeholder} placeholder={s.placeholder} placeholderTextColor={colors.textMuted} value={p.query} onChangeText={p.onQuery}
            onSubmitEditing={() => p.onSubmit(p.query)} returnKeyType="search" autoFocus style={styles.input} />
          <View style={styles.mic}><Icon name="mic" size={20} color={colors.shopGreen} /></View>
        </View>
      </View>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.body}>
        {!typing ? (
          <>
            <View style={styles.hint}>
              <Icon name="globe" size={20} color={colors.shopGreen} />
              <AppText style={styles.hintText}>{s.hint}</AppText>
            </View>
            {p.recents.length > 0 ? (
              <View style={styles.section}>
                <View style={styles.head}>
                  <AppText accessibilityRole="header" style={styles.sec}>{s.recent}</AppText>
                  <Pressable accessibilityRole="button" accessibilityLabel={s.clear} onPress={p.onClearRecents} style={styles.back}>
                    <AppText style={styles.clear}>{s.clear}</AppText>
                  </Pressable>
                </View>
                <View style={styles.chips}>
                  {p.recents.map((r) => (
                    <Pressable key={r} accessibilityRole="button" accessibilityLabel={r} onPress={() => p.onSubmit(r)} style={styles.chip}>
                      <Icon name="clock" size={16} color={colors.textMuted} />
                      <AppText style={styles.chipText}>{r}</AppText>
                    </Pressable>
                  ))}
                </View>
              </View>
            ) : null}
            {lastOrder.length > 0 ? (
              <View style={styles.section}>
                <AppText accessibilityRole="header" style={styles.sec}>{s.lastOrder}</AppText>
                {lastOrder.map((it, i) => {
                  const v = it.variants.find((x) => x.id === it.suggested_variant_id) ?? it.variants.find((x) => x.available) ?? it.variants[0];
                  if (!v) return null;
                  const name = pickName(it, p.lang);
                  const other = pickName(it, p.lang === 'ta' ? 'en' : 'ta');
                  const many = it.variants.length > 1;
                  return (
                    <View key={it.id} style={[styles.item, i > 0 && styles.itemLine]}>
                      <Pressable accessibilityRole="button" accessibilityLabel={name} onPress={() => p.onOpenProduct(it.id)} style={styles.itemMain}>
                        <View style={styles.thumb}>{it.image ? <Image source={{ uri: it.image }} style={StyleSheet.absoluteFill} contentFit="cover" /> : null}</View>
                        <View style={styles.flex}>
                          <AppText style={styles.itemName} numberOfLines={1}>{name}</AppText>
                          <AppText style={styles.itemSub} numberOfLines={1}>{`${other} · ${v.size} · ${rupees(v.price)}`}</AppText>
                        </View>
                      </Pressable>
                      <Pressable accessibilityRole="button" accessibilityLabel={`${all.add} ${name}`} disabled={!v.available}
                        onPress={() => (many ? p.onOpenSizes?.(it.id) : p.onAdd?.(v.id))} style={styles.add}>
                        <AppText style={styles.addText}>{all.add}</AppText>
                      </Pressable>
                    </View>
                  );
                })}
              </View>
            ) : null}
            <View style={styles.help}>
              <View style={styles.flex}>
                <AppText style={styles.helpTitle}>{s.cantFind}</AppText>
                <AppText style={styles.helpBody}>{s.cantFindBody}</AppText>
              </View>
              <Pressable accessibilityRole="button" accessibilityLabel={all.homePage.listCta} onPress={p.onSendList} style={styles.helpBtn}>
                <Icon name="camera" size={22} color={colors.white} />
              </Pressable>
            </View>
          </>
        ) : (
          <View>
            {p.error ? <AppText variant="small" color={colors.kumkum}>{s.failed}</AppText> : null}
            {p.suggestions?.queries.map((q) => row(`q-${q}`, q, () => p.onSubmit(q)))}
            {p.suggestions?.categories.map((c) => row(`c-${c.id}`, pickName(c, p.lang), () => p.onOpenCategory(c.id), s.categories))}
            {p.suggestions?.products.map((x) => row(`p-${x.id}`, pickName(x, p.lang), () => p.onOpenProduct(x.id), x.from_price != null ? rupees(x.from_price) : undefined))}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.white },
  flex: { flex: 1 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 8, paddingLeft: 4, paddingRight: 12, borderBottomWidth: 1, borderBottomColor: colors.divider },
  back: { minWidth: tap.min, minHeight: tap.min, justifyContent: 'center', alignItems: 'center' },
  field: { flex: 1, height: 48, flexDirection: 'row', alignItems: 'center', gap: 8, paddingLeft: 12, paddingRight: 4, borderRadius: 14, borderWidth: 1.5, borderColor: colors.shopGreen },
  input: { flex: 1, height: '100%', fontSize: 15, color: colors.text, padding: 0 },
  mic: { width: 40, height: 40, borderRadius: 20, backgroundColor: tags.free.bg, alignItems: 'center', justifyContent: 'center' },
  body: { padding: 16, gap: 24, paddingBottom: 40 },
  hint: { flexDirection: 'row', gap: 10, alignItems: 'flex-start', backgroundColor: colors.shopGreenTint, borderRadius: 12, padding: 12 },
  hintText: { flex: 1, fontSize: 13, lineHeight: 19 },
  section: { gap: 10 },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  sec: { fontFamily: FONT.title, fontSize: 18, lineHeight: 22 },
  clear: { fontFamily: FONT.title, fontSize: 14, lineHeight: 20, color: colors.textMuted },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { minHeight: tap.min, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, borderRadius: 22, borderWidth: 1, borderColor: colors.chipBorder },
  chipText: { fontSize: 14, lineHeight: 18 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8 },
  itemLine: { borderTopWidth: 1, borderTopColor: colors.divider },
  itemMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12 },
  thumb: { width: 52, height: 52, borderRadius: 12, overflow: 'hidden', backgroundColor: colors.tileBg },
  itemName: { fontSize: 14, lineHeight: 18, fontWeight: '600' },
  itemSub: { fontSize: 12, lineHeight: 16, color: colors.textMuted },
  add: { height: tap.min, minWidth: 72, paddingHorizontal: 12, borderRadius: 10, borderWidth: 1.5, borderColor: colors.shopGreen, alignItems: 'center', justifyContent: 'center' },
  addText: { fontFamily: FONT.title, fontSize: 14, lineHeight: 20, letterSpacing: 0.8, color: colors.shopGreen },
  help: { flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: colors.cream, borderRadius: 16, padding: 16 },
  helpTitle: { fontSize: 15, lineHeight: 20, fontWeight: '700' },
  helpBody: { fontSize: 13, lineHeight: 18, color: colors.creamText, marginTop: 2 },
  row: { minHeight: tap.min, justifyContent: 'center', borderBottomWidth: 1, borderBottomColor: colors.border },
  helpBtn: { width: 48, height: 48, borderRadius: 12, backgroundColor: colors.shopGreen, alignItems: 'center', justifyContent: 'center' },
});
