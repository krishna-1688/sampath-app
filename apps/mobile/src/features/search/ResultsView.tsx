import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import Svg, { Rect } from 'react-native-svg';
import { colors, t, type Lang } from '@sampath/shared';
import type { SearchResult } from '@sampath/api';
import { AppText, FONT } from '../../ui/Text';
import { Button } from '../../ui/Button';
import { Field } from '../../ui/Field';
import { Header } from '../../ui/Header';
import { ProductGrid } from '../../ui/ProductGrid';
import { SearchWords } from '../../ui/SearchBox';
import { GridSkeleton } from '../../ui/Skeleton';

export type AskState = 'idle' | 'sent' | 'duplicate' | 'failed';

export interface ResultsViewProps {
  /** Null while the first answer is on its way. */
  result: SearchResult | null;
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
        <Rect x={4} y={24} width={64} height={3} rx={1.5} fill={colors.creamLine} />
        <Rect x={4} y={52} width={64} height={3} rx={1.5} fill={colors.creamLine} />
        <Rect x={10} y={4} width={10} height={20} rx={2} fill={colors.shopGreen} />
        <Rect x={23} y={9} width={10} height={15} rx={2} fill={colors.festivalBrown} />
        <Rect x={36} y={4} width={12} height={20} rx={2} fill="none" stroke={colors.creamInk} strokeWidth={1.5} strokeDasharray="3 2" />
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
  const [request, setRequest] = useState(p.query);
  useEffect(() => setRequest(p.query), [p.query]);

  const top = (
    <Header onBack={p.onBack} backLabel={all.searchPage.back} right={
      <View style={styles.field}><SearchWords text={p.query} clearLabel={all.searchPage.clear} onClear={p.onEdit ?? p.onBack} /></View>
    } />
  );
  const result = p.result;
  if (!result) return <View style={styles.white}>{top}<View style={styles.wait}><GridSkeleton /></View></View>;

  if (result.items.length === 0) {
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
                  <Field accessibilityLabel={s.askTitle} value={request} onChangeText={setRequest} />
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
  const count = result.count ?? result.items.length;
  return (
    <View style={styles.white}>
      {top}
      <ProductGrid items={result.items} lang={p.lang} h={p} header={
        <View style={styles.meta}>
          {result.corrected && result.showing_for ? (
            <>
              <AppText style={styles.metaMain}>{s.showingFor.replace('{q}', result.showing_for)}</AppText>
              <View style={styles.metaRow}>
                <AppText style={styles.metaSub}>{s.youTyped.replace('{q}', p.query)}</AppText>
                <AppText style={styles.metaSub}>{` · ${s.count.replace('{n}', String(count))}`}</AppText>
              </View>
            </>
          ) : (
            <AppText style={styles.metaMain}>{s.count.replace('{n}', String(count))}</AppText>
          )}
        </View>
      } />
    </View>
  );
}

const styles = StyleSheet.create({
  white: { flex: 1, backgroundColor: colors.white },
  field: { flex: 1000, paddingRight: 8 },
  wait: { padding: 16 },
  meta: { paddingBottom: 14 },
  metaMain: { fontFamily: FONT.bodyStrong, fontSize: 14, lineHeight: 20 },
  metaRow: { flexDirection: 'row', flexWrap: 'wrap' },
  metaSub: { fontSize: 12, lineHeight: 17, color: colors.textMuted },
  none: { padding: 20, gap: 12, alignItems: 'stretch' },
  shelfTile: { alignSelf: 'center', width: 132, height: 108, borderRadius: 28, backgroundColor: colors.cream, alignItems: 'center', justifyContent: 'center', marginTop: 24 },
  noneTitle: { fontFamily: FONT.title, fontSize: 22, lineHeight: 30, textAlign: 'center', marginTop: 8 },
  noneBody: { fontSize: 14, lineHeight: 21, color: colors.textMuted, textAlign: 'center' },
  askCard: { backgroundColor: colors.page, borderRadius: 18, padding: 16, gap: 12, marginTop: 8 },
  askTitle: { fontFamily: FONT.title, fontSize: 15, lineHeight: 21 },
});
