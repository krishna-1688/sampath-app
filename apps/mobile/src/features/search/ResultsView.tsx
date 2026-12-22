import { useEffect, useState } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import Svg, { Rect } from 'react-native-svg';
import { colors, t, tap, type Lang } from '@sampath/shared';
import type { Item, SearchResult } from '@sampath/api';
import { AppText, FONT } from '../../ui/Text';
import { Button } from '../../ui/Button';
import { Icon } from '../../ui/Icon';
import { ItemCard } from '../../ui/ItemCard';
import { itemLabels } from '../../ui/itemLabels';

export type AskState = 'idle' | 'sent' | 'duplicate' | 'failed';

export interface ResultsViewProps {
  result: SearchResult;
  lang: Lang;
  query: string;
  signedIn: boolean;
  askState: AskState;
  qtyOf: (variantId: string) => number;
  onAsk: (text: string) => void;
  onLogin: () => void;
  onSendList: () => void;
  onOpenProduct: (id: string) => void;
  onAdd: (variantId: string) => void;
  onChange: (variantId: string, qty: number) => void;
  onRemove: (variantId: string) => void;
  onOpenSizes: (productId: string) => void;
  onNotify: (productId: string) => void;
  onBack: () => void;
  /** ✕ in the field: back to the search screen to change the words. */
  onEdit?: () => void;
}

/** Shelf with a gap (design 11b, decorative). */
function Shelf() {
  return (
    <View style={styles.shelfTile}>
      <Svg width={72} height={56} viewBox="0 0 72 56" accessible={false}>
        <Rect x={4} y={24} width={64} height={3} rx={1.5} fill="#E2C97A" />
        <Rect x={4} y={52} width={64} height={3} rx={1.5} fill="#E2C97A" />
        <Rect x={10} y={4} width={10} height={20} rx={2} fill={colors.shopGreen} />
        <Rect x={23} y={9} width={10} height={15} rx={2} fill={colors.festivalBrown} />
        <Rect x={36} y={4} width={12} height={20} rx={2} fill="none" stroke="#C9A64A" strokeWidth={1.5} strokeDasharray="3 2" />
        <Rect x={51} y={6} width={10} height={18} rx={2} fill={colors.shopGreen} />
        <Rect x={10} y={34} width={13} height={18} rx={2} fill={colors.chipBorder} />
        <Rect x={27} y={36} width={10} height={16} rx={2} fill={colors.shopGreen} />
        <Rect x={41} y={31} width={12} height={21} rx={2} fill={colors.festivalBrown} />
      </Svg>
    </View>
  );
}

/** No dead ends: zero results always offer "Ask the shop" and "Send a photo of your list". */
export function ResultsView(p: ResultsViewProps) {
  const all = t(p.lang);
  const s = all.results;
  const labels = itemLabels(p.lang);
  const none = p.result.items.length === 0;
  const [request, setRequest] = useState(p.query);
  useEffect(() => setRequest(p.query), [p.query]);

  const top = (
    <View style={styles.top}>
      <Pressable accessibilityRole="button" accessibilityLabel={all.searchPage.back} onPress={p.onBack} style={styles.iconBtn}>
        <Icon name="back" size={22} strokeWidth={2.2} />
      </Pressable>
      <View style={styles.field}>
        <Icon name="search" size={20} color={colors.textMuted} />
        <AppText style={styles.fieldText} numberOfLines={1}>{p.query}</AppText>
        <Pressable accessibilityRole="button" accessibilityLabel={all.searchPage.clear} onPress={p.onEdit ?? p.onBack} style={styles.iconBtn}>
          <Icon name="close" size={20} color={colors.textMuted} />
        </Pressable>
      </View>
    </View>
  );

  if (none) {
    return (
      <View style={styles.white}>
        {top}
        <ScrollView contentContainerStyle={styles.none} keyboardShouldPersistTaps="handled">
          <Shelf />
          <AppText accessibilityRole="header" style={styles.noneTitle}>{s.noneTitle.replace('{q}', p.query)}</AppText>
          <AppText style={styles.noneBody}>{s.noneBody}</AppText>
          <View style={styles.askCard}>
            <AppText style={styles.askTitle}>{s.askTitle}</AppText>
            {p.askState === 'sent' ? <AppText variant="bodyStrong" color={colors.shopGreen}>{s.asked}</AppText>
              : p.askState === 'duplicate' ? <AppText variant="bodyStrong" color={colors.textMuted}>{s.alreadyAsked}</AppText>
              : p.signedIn ? (
                <>
                  <TextInput accessibilityLabel={s.askTitle} value={request} onChangeText={setRequest} style={styles.askInput} />
                  {p.askState === 'failed' ? <AppText variant="small" color={colors.kumkum} accessibilityRole="alert">{s.askFailed}</AppText> : null}
                  <Button label={s.ask} onPress={() => p.onAsk(request.trim() || p.query)} />
                </>
              ) : <Button label={s.loginToAsk} onPress={p.onLogin} />}
          </View>
          <Button label={s.sendList} variant="secondary" onPress={p.onSendList} />
        </ScrollView>
      </View>
    );
  }
  const count = p.result.count ?? p.result.items.length;
  return (
    <View style={styles.white}>
      {top}
      <View style={styles.meta}>
        {p.result.corrected && p.result.showing_for ? (
          <>
            <AppText style={styles.metaMain}>{s.showingFor.replace('{q}', p.result.showing_for)}</AppText>
            <View style={styles.metaRow}>
              <AppText style={styles.metaSub}>{s.youTyped.replace('{q}', p.query)}</AppText>
              <AppText style={styles.metaSub}>{` · ${s.count.replace('{n}', String(count))}`}</AppText>
            </View>
          </>
        ) : (
          <AppText style={styles.metaMain}>{s.count.replace('{n}', String(count))}</AppText>
        )}
      </View>
      <FlatList
        style={styles.grid}
        contentContainerStyle={styles.content}
        numColumns={2}
      // Smoothness on 3 GB phones: a small first render, small batches, a short window kept in memory.
      initialNumToRender={6}
      maxToRenderPerBatch={6}
      windowSize={7}
      removeClippedSubviews
        columnWrapperStyle={styles.col}
        data={p.result.items}
        keyExtractor={(i: Item) => i.id}
        renderItem={({ item }) => (
          <View style={styles.cell}>
            <ItemCard item={item} lang={p.lang} qty={p.qtyOf(item.suggested_variant_id ?? item.variants[0]?.id ?? '')} labels={labels}
              onPress={p.onOpenProduct} onAdd={p.onAdd} onChange={p.onChange} onRemove={p.onRemove} onOpenSizes={p.onOpenSizes} onNotify={p.onNotify} />
          </View>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  white: { flex: 1, backgroundColor: colors.white },
  top: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 8, paddingLeft: 4, paddingRight: 12, borderBottomWidth: 1, borderBottomColor: colors.divider },
  iconBtn: { width: tap.min, height: tap.min, alignItems: 'center', justifyContent: 'center' },
  field: { flex: 1, height: 48, flexDirection: 'row', alignItems: 'center', gap: 8, paddingLeft: 12, borderRadius: 14, borderWidth: 1.5, borderColor: colors.shopGreen },
  fieldText: { flex: 1, fontSize: 15, lineHeight: 20, fontWeight: '700' },
  meta: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 6 },
  metaMain: { fontSize: 13, lineHeight: 18, color: colors.textMuted },
  metaRow: { flexDirection: 'row', flexWrap: 'wrap' },
  metaSub: { fontSize: 12, lineHeight: 16, color: colors.textMuted },
  grid: { flex: 1, backgroundColor: colors.page },
  content: { padding: 8, paddingBottom: 120 },
  col: { gap: 8 },
  cell: { flex: 1, marginBottom: 8 },
  none: { padding: 16, gap: 12, alignItems: 'stretch' },
  shelfTile: { alignSelf: 'center', width: 108, height: 88, borderRadius: 20, backgroundColor: colors.cream, alignItems: 'center', justifyContent: 'center', marginTop: 24 },
  noneTitle: { fontFamily: FONT.title, fontSize: 24, lineHeight: 30, textAlign: 'center', marginTop: 8 },
  noneBody: { fontSize: 14, lineHeight: 20, color: colors.textMuted, textAlign: 'center' },
  askCard: { backgroundColor: colors.iconBg, borderRadius: 18, padding: 14, gap: 10, marginTop: 8 },
  askTitle: { fontFamily: FONT.title, fontSize: 15, lineHeight: 20 },
  askInput: { height: 50, borderRadius: 12, borderWidth: 1, borderColor: colors.chipBorder, backgroundColor: colors.white, paddingHorizontal: 12, fontSize: 15, fontWeight: '600', color: colors.text },
});
