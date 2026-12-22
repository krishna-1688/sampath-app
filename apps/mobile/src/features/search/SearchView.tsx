import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { colors, pickName, radii, rupees, t, tap, type Lang } from '@sampath/shared';
import type { Item, Suggest } from '@sampath/api';
import { AppText, FONT } from '../../ui/Text';
import { AddButton } from '../../ui/AddButton';
import { Header } from '../../ui/Header';
import { Icon, type IconName } from '../../ui/Icon';
import { Picture } from '../../ui/Picture';
import { SearchField } from '../../ui/SearchBox';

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
  const row = (key: string, icon: IconName, label: string, onPress: () => void, hint?: string) => (
    <Pressable key={key} accessibilityRole="button" accessibilityLabel={hint ? `${label} ${hint}` : label} onPress={onPress} style={({ pressed }) => [styles.row, pressed && styles.rowOn]}>
      <View style={styles.rowIcon}><Icon name={icon} size={17} color={colors.textMuted} /></View>
      <AppText style={styles.rowText} numberOfLines={1}>{label}</AppText>
      {hint ? <AppText variant="small" color={colors.textMuted}>{hint}</AppText> : null}
      <Icon name="chevronRight" size={16} color={colors.chipBorder} strokeWidth={2.4} />
    </Pressable>
  );
  const lastOrder = (p.lastOrder ?? []).slice(0, LAST_ORDER_ROWS);
  return (
    <View style={styles.screen}>
      <Header onBack={p.onBack} backLabel={s.back} right={
        <View style={styles.field}>
          <SearchField autoFocus value={p.query} hint={s.placeholder} clearLabel={s.clear} onChangeText={p.onQuery} onClear={() => p.onQuery('')} onSubmitEditing={() => p.onSubmit(p.query)} />
        </View>
      } />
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
                        <Picture uri={it.image} name={it.name_en} glyph={26} style={styles.thumb} />
                        <View style={styles.flex}>
                          <AppText style={styles.itemName} numberOfLines={1}>{name}</AppText>
                          <AppText style={styles.itemSub} numberOfLines={1}>{`${other} · ${v.size} · ${rupees(v.price)}`}</AppText>
                        </View>
                      </Pressable>
                      <AddButton label={all.add} accessibilityLabel={`${all.add} ${name}`} disabled={!v.available} options={many}
                        onPress={() => (many ? p.onOpenSizes?.(it.id) : p.onAdd?.(v.id))} />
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
          <View style={styles.found}>
            {p.error ? <AppText variant="small" color={colors.kumkum}>{s.failed}</AppText> : null}
            {p.suggestions?.queries.map((q) => row(`q-${q}`, 'search', q, () => p.onSubmit(q)))}
            {p.suggestions?.categories.map((c) => row(`c-${c.id}`, 'store', pickName(c, p.lang), () => p.onOpenCategory(c.id), s.categories))}
            {p.suggestions?.products.map((x) => row(`p-${x.id}`, 'bag', pickName(x, p.lang), () => p.onOpenProduct(x.id), x.from_price != null ? rupees(x.from_price) : undefined))}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  field: { flex: 1000, paddingRight: 8 },
  found: { marginTop: -8 },
  row: { minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 12, borderBottomWidth: 1, borderBottomColor: colors.divider },
  rowOn: { backgroundColor: colors.page },
  rowIcon: { width: 34, height: 34, borderRadius: 17, backgroundColor: colors.chipBg, alignItems: 'center', justifyContent: 'center' },
  rowText: { flex: 1 },
  screen: { flex: 1, backgroundColor: colors.white },
  flex: { flex: 1 },
  back: { minWidth: tap.min, minHeight: tap.min, justifyContent: 'center', alignItems: 'center' },
  body: { padding: 16, gap: 24, paddingBottom: 40 },
  hint: { flexDirection: 'row', gap: 10, alignItems: 'flex-start', backgroundColor: colors.shopGreenTint, borderRadius: 12, padding: 12 },
  hintText: { flex: 1, fontSize: 13, lineHeight: 19 },
  section: { gap: 10 },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  sec: { fontFamily: FONT.title, fontSize: 18, lineHeight: 25 },
  clear: { fontFamily: FONT.title, fontSize: 14, lineHeight: 20, color: colors.textMuted },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { minHeight: tap.min, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, borderRadius: 22, backgroundColor: colors.chipBg },
  chipText: { fontSize: 14, lineHeight: 18 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8 },
  itemLine: { borderTopWidth: 1, borderTopColor: colors.divider },
  itemMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12 },
  thumb: { width: 54, height: 54, borderRadius: radii.image },
  itemName: { fontSize: 14, lineHeight: 18, fontFamily: FONT.bodyStrong },
  itemSub: { fontSize: 12, lineHeight: 16, color: colors.textMuted },
  help: { flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: colors.cream, borderRadius: 16, padding: 16 },
  helpTitle: { fontSize: 15, lineHeight: 20, fontFamily: FONT.bodyStrong },
  helpBody: { fontSize: 13, lineHeight: 18, color: colors.creamText, marginTop: 2 },
  helpBtn: { width: 48, height: 48, borderRadius: 12, backgroundColor: colors.shopGreen, alignItems: 'center', justifyContent: 'center' },
});
