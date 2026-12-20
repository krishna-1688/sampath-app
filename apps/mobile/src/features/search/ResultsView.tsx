import { FlatList, StyleSheet, View } from 'react-native';
import { colors, t, type Lang } from '@sampath/shared';
import type { Item, SearchResult } from '@sampath/api';
import { AppText } from '../../ui/Text';
import { Button } from '../../ui/Button';
import { ItemCard } from '../../ui/ItemCard';
import { itemLabels } from '../../ui/itemLabels';

export type AskState = 'idle' | 'sent' | 'duplicate';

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
}

/** No dead ends: zero results always offer "Ask the shop" and "Send a photo of your list". */
export function ResultsView(p: ResultsViewProps) {
  const s = t(p.lang).results;
  const labels = itemLabels(p.lang);
  const none = p.result.items.length === 0;

  if (none) {
    return (
      <View style={styles.none}>
        <AppText variant="title" accessibilityRole="header">{s.noneTitle}</AppText>
        <AppText variant="body" color={colors.textMuted}>{s.noneBody}</AppText>
        {p.askState === 'sent' ? <AppText variant="bodyStrong" color={colors.shopGreen}>{s.asked}</AppText>
          : p.askState === 'duplicate' ? <AppText variant="bodyStrong" color={colors.textMuted}>{s.alreadyAsked}</AppText>
          : p.signedIn ? <Button label={s.ask} onPress={() => p.onAsk(p.query)} />
          : <Button label={s.loginToAsk} onPress={p.onLogin} />}
        <Button label={s.sendList} variant="secondary" onPress={p.onSendList} />
      </View>
    );
  }
  return (
    <FlatList
      style={styles.screen}
      contentContainerStyle={styles.content}
      numColumns={2}
      columnWrapperStyle={styles.col}
      data={p.result.items}
      keyExtractor={(i: Item) => i.id}
      ListHeaderComponent={p.result.corrected && p.result.showing_for
        ? <AppText variant="bodyStrong" style={styles.banner}>{s.showingFor.replace('{q}', p.result.showing_for)}</AppText> : undefined}
      renderItem={({ item }) => (
        <View style={styles.cell}>
          <ItemCard item={item} lang={p.lang} qty={p.qtyOf(item.suggested_variant_id ?? item.variants[0]?.id ?? '')} labels={labels}
            onPress={p.onOpenProduct} onAdd={p.onAdd} onChange={p.onChange} onRemove={p.onRemove} onOpenSizes={p.onOpenSizes} onNotify={p.onNotify} />
        </View>
      )}
    />
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.page },
  content: { padding: 8, paddingBottom: 96 },
  col: { gap: 8 },
  cell: { flex: 1, marginBottom: 8 },
  banner: { paddingVertical: 8 },
  none: { flex: 1, backgroundColor: colors.white, padding: 24, gap: 12, justifyContent: 'center' },
});
